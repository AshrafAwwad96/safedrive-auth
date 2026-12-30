using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SafeDriveAuth.Api.Contracts;
using SafeDriveAuth.Api.Data;
using SafeDriveAuth.Api.Email;
using SafeDriveAuth.Api.Entities;
using SafeDriveAuth.Api.Options;

namespace SafeDriveAuth.Api.Services;

public enum RegisterResult { Created, DuplicateEmail }

public enum ResetResult { Done, InvalidOrExpired }

/// <summary>
/// Register, login, logout and the forgot / reset password flow. The controller only maps the results to HTTP;
/// the rules live here so they can be unit tested.
/// </summary>
public sealed class AuthService(
    AppDbContext db,
    IPasswordHasher hasher,
    ITokenService tokens,
    IEmailSender email,
    TimeProvider time,
    IOptions<PasswordResetOptions> resetOptions,
    IOptions<AppOptions> appOptions,
    ILogger<AuthService> logger)
{
    /// <summary>A real BCrypt hash, so a login with an unknown e-mail takes as long as one with a wrong password.</summary>
    private static readonly Lazy<string> DummyHash = new(() => BCrypt.Net.BCrypt.HashPassword("not-a-real-password", 12));

    public static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();

    public async Task<RegisterResult> RegisterAsync(RegisterRequest request, CancellationToken cancellationToken = default)
    {
        var emailAddress = NormalizeEmail(request.Email!);
        if (await db.Users.AnyAsync(u => u.Email == emailAddress, cancellationToken))
            return RegisterResult.DuplicateEmail;

        db.Users.Add(new User
        {
            FullName = request.FullName!.Trim(),
            Email = emailAddress,
            PhoneNumber = string.IsNullOrWhiteSpace(request.PhoneNumber) ? null : request.PhoneNumber.Trim(),
            PasswordHash = hasher.Hash(request.Password!),
            CreatedAt = time.GetUtcNow().UtcDateTime
        });

        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            // Two registrations with the same e-mail at the same moment: the unique index refused the second one.
            db.ChangeTracker.Clear();
            if (await db.Users.AnyAsync(u => u.Email == emailAddress, cancellationToken))
                return RegisterResult.DuplicateEmail;
            throw;
        }

        return RegisterResult.Created;
    }

    /// <summary>Null for a wrong e-mail and for a wrong password alike, so the caller cannot tell them apart.</summary>
    public async Task<AuthResponse?> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default)
    {
        var emailAddress = NormalizeEmail(request.Email!);
        var user = await db.Users.FirstOrDefaultAsync(u => u.Email == emailAddress, cancellationToken);

        if (user is null)
        {
            hasher.Verify(request.Password!, DummyHash.Value);
            return null;
        }

        if (!hasher.Verify(request.Password!, user.PasswordHash))
            return null;

        return IssueToken(user);
    }

    public async Task<UserDto?> GetUserAsync(int userId, CancellationToken cancellationToken = default) =>
        await db.Users.Where(u => u.Id == userId).Select(u => ToDto(u)).FirstOrDefaultAsync(cancellationToken);

    /// <summary>Ends every session of the user: tokens issued before carry the old version and are refused.</summary>
    public async Task LogoutAsync(int userId, CancellationToken cancellationToken = default)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);
        if (user is null)
            return;

        user.TokenVersion++;
        await db.SaveChangesAsync(cancellationToken);
    }

    /// <summary>
    /// Sends a reset link when the e-mail belongs to an account. The caller answers the same way either way, so the
    /// form cannot be used to find out who has an account. A new request replaces older links.
    /// </summary>
    public async Task RequestPasswordResetAsync(string emailAddress, CancellationToken cancellationToken = default)
    {
        var normalized = NormalizeEmail(emailAddress);
        var user = await db.Users.FirstOrDefaultAsync(u => u.Email == normalized, cancellationToken);
        if (user is null)
        {
            logger.LogInformation("Password reset requested for an e-mail without an account.");
            return;
        }

        var now = time.GetUtcNow().UtcDateTime;
        var olderLinks = await db.PasswordResetTokens
            .Where(t => t.UserId == user.Id && t.UsedAt == null)
            .ToListAsync(cancellationToken);
        foreach (var older in olderLinks)
            older.UsedAt = now;   // only the newest link works

        var token = WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(32));
        var minutes = resetOptions.Value.LinkLifetimeMinutes;
        db.PasswordResetTokens.Add(new PasswordResetToken
        {
            UserId = user.Id,
            TokenHash = Hash(token),
            CreatedAt = now,
            ExpiresAt = now.AddMinutes(minutes)
        });
        await db.SaveChangesAsync(cancellationToken);

        var link = $"{appOptions.Value.FrontendUrl.TrimEnd('/')}/reset-password?token={Uri.EscapeDataString(token)}";
        var (html, text) = PasswordResetEmail.Build(user.FullName, link, minutes);
        try
        {
            await email.SendAsync(user.FullName, user.Email, PasswordResetEmail.Subject, html, text, cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // The answer to the user stays the same; the log says why no e-mail arrived (for example smtp4dev not running).
            logger.LogError(ex, "The password reset e-mail for user {UserId} could not be sent.", user.Id);
        }
    }

    /// <summary>True while the link can still be used (lets the page show "expired" before the user types a password).</summary>
    public async Task<bool> IsResetTokenValidAsync(string token, CancellationToken cancellationToken = default) =>
        await FindUsableTokenAsync(token, cancellationToken) is not null;

    public async Task<ResetResult> ResetPasswordAsync(ResetPasswordRequest request, CancellationToken cancellationToken = default)
    {
        var resetToken = await FindUsableTokenAsync(request.Token!, cancellationToken);
        if (resetToken is null)
            return ResetResult.InvalidOrExpired;

        resetToken.UsedAt = time.GetUtcNow().UtcDateTime;   // works once
        resetToken.User.PasswordHash = hasher.Hash(request.Password!);
        resetToken.User.TokenVersion++;                      // signs out every device that used the old password
        await db.SaveChangesAsync(cancellationToken);
        return ResetResult.Done;
    }

    private async Task<PasswordResetToken?> FindUsableTokenAsync(string token, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(token))
            return null;

        var hash = Hash(token);
        var now = time.GetUtcNow().UtcDateTime;
        return await db.PasswordResetTokens
            .Include(t => t.User)
            .FirstOrDefaultAsync(t => t.TokenHash == hash && t.UsedAt == null && t.ExpiresAt > now, cancellationToken);
    }

    private AuthResponse IssueToken(User user)
    {
        var (token, expiresAt) = tokens.CreateAccessToken(user);
        return new AuthResponse(token, expiresAt, ToDto(user));
    }

    private static UserDto ToDto(User user) => new(user.Id, user.FullName, user.Email, user.PhoneNumber);

    internal static string Hash(string token) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}
