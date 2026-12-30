using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.JsonWebTokens;
using SafeDriveAuth.Api.Contracts;
using SafeDriveAuth.Api.Services;

namespace SafeDriveAuth.Tests;

public sealed class RegisterTests : IDisposable
{
    private readonly TestHost _host = new();

    private static RegisterRequest Valid(string email = "Ali.Hassan@Mail.com") => new()
    {
        FullName = "  Ali Hassan ",
        Email = email,
        Password = "Secret123",
        ConfirmPassword = "Secret123"
    };

    [Fact]
    public async Task Saves_the_account_with_a_hashed_password_and_a_lower_case_email()
    {
        var result = await _host.Auth.RegisterAsync(Valid());

        Assert.Equal(RegisterResult.Created, result);
        var user = _host.StoredUser("ali.hassan@mail.com");
        Assert.Equal("Ali Hassan", user.FullName);
        Assert.NotEqual("Secret123", user.PasswordHash);
        Assert.DoesNotContain("Secret123", user.PasswordHash);
        Assert.True(_host.Hasher.Verify("Secret123", user.PasswordHash));
    }

    [Fact]
    public async Task Refuses_an_email_that_is_already_registered_whatever_its_case()
    {
        await _host.Auth.RegisterAsync(Valid());

        var result = await _host.Auth.RegisterAsync(Valid(" ALI.HASSAN@mail.COM "));

        Assert.Equal(RegisterResult.DuplicateEmail, result);
        Assert.Equal(1, await _host.Db.Users.CountAsync());
    }

    [Theory]
    [InlineData("", "ali@mail.com", "Secret123", "Secret123", "FullName")]
    [InlineData("Ali Hassan", "ali@mail", "Secret123", "Secret123", "Email")]
    [InlineData("Ali Hassan", "not an email", "Secret123", "Secret123", "Email")]
    [InlineData("Ali Hassan", "ali@mail.com", "short", "short", "Password")]
    [InlineData("Ali Hassan", "ali@mail.com", "Secret123", "Secret124", "ConfirmPassword")]
    public void The_backend_validates_every_field(string name, string email, string password, string confirm, string invalidField)
    {
        var request = new RegisterRequest { FullName = name, Email = email, Password = password, ConfirmPassword = confirm };
        var errors = new List<ValidationResult>();

        var valid = Validator.TryValidateObject(request, new ValidationContext(request), errors, validateAllProperties: true);

        Assert.False(valid);
        Assert.Contains(errors, e => e.MemberNames.Contains(invalidField));
    }

    public void Dispose() => _host.Dispose();
}

public sealed class LoginTests : IAsyncLifetime
{
    private readonly TestHost _host = new();

    public Task InitializeAsync() =>
        _host.Auth.RegisterAsync(new RegisterRequest
        {
            FullName = "Ali Hassan", Email = "ali@mail.com", Password = "Secret123", ConfirmPassword = "Secret123"
        });

    public Task DisposeAsync()
    {
        _host.Dispose();
        return Task.CompletedTask;
    }

    [Fact]
    public async Task A_correct_email_and_password_return_a_signed_token_for_that_user()
    {
        var result = await _host.Auth.LoginAsync(new LoginRequest { Email = "ALI@mail.com", Password = "Secret123" });

        Assert.NotNull(result);
        Assert.Equal("Ali Hassan", result.User.FullName);
        var token = new JsonWebTokenHandler().ReadJsonWebToken(result.Token);
        Assert.Equal(result.User.Id.ToString(), token.Subject);
        Assert.Equal(_host.Clock.GetUtcNow().UtcDateTime.AddMinutes(60), result.ExpiresAt);
    }

    [Fact]
    public async Task A_wrong_email_and_a_wrong_password_give_the_same_answer()
    {
        var wrongEmail = await _host.Auth.LoginAsync(new LoginRequest { Email = "nobody@mail.com", Password = "Secret123" });
        var wrongPassword = await _host.Auth.LoginAsync(new LoginRequest { Email = "ali@mail.com", Password = "Secret999" });

        Assert.Null(wrongEmail);
        Assert.Null(wrongPassword);
    }

    [Fact]
    public async Task Logout_ends_the_session_by_changing_the_token_version()
    {
        var user = _host.StoredUser("ali@mail.com");

        await _host.Auth.LogoutAsync(user.Id);

        Assert.Equal(user.TokenVersion + 1, _host.StoredUser("ali@mail.com").TokenVersion);
    }

}

public sealed class PasswordResetTests : IAsyncLifetime
{
    private readonly TestHost _host = new();

    public Task InitializeAsync() =>
        _host.Auth.RegisterAsync(new RegisterRequest
        {
            FullName = "Ali Hassan", Email = "ali@mail.com", Password = "Secret123", ConfirmPassword = "Secret123"
        });

    public Task DisposeAsync()
    {
        _host.Dispose();
        return Task.CompletedTask;
    }

    /// <summary>Requests a reset and reads the token from the link in the e-mail, as the user would.</summary>
    private async Task<string> RequestLinkAsync()
    {
        await _host.Auth.RequestPasswordResetAsync("ali@mail.com");
        var mail = _host.Mail.Sent[^1];
        return Uri.UnescapeDataString(Regex.Match(mail.Text, @"token=([^\s]+)").Groups[1].Value);
    }

    private ResetPasswordRequest NewPassword(string token, string password = "NewSecret1") =>
        new() { Token = token, Password = password, ConfirmPassword = password };

    [Fact]
    public async Task An_unknown_email_gets_no_email_but_the_same_answer()
    {
        await _host.Auth.RequestPasswordResetAsync("nobody@mail.com");

        Assert.Empty(_host.Mail.Sent);
    }

    [Fact]
    public async Task The_email_carries_a_link_to_the_app_and_only_a_hash_is_stored()
    {
        var token = await RequestLinkAsync();

        var mail = Assert.Single(_host.Mail.Sent);
        Assert.Equal("ali@mail.com", mail.To);
        Assert.Contains("http://localhost:4300/reset-password?token=", mail.Text);
        var stored = await _host.Db.PasswordResetTokens.SingleAsync();
        Assert.NotEqual(token, stored.TokenHash);
        Assert.Equal(AuthService.Hash(token), stored.TokenHash);
        Assert.Equal(_host.Clock.GetUtcNow().UtcDateTime.AddMinutes(15), stored.ExpiresAt);
    }

    [Fact]
    public async Task The_new_password_works_and_the_old_one_stops_working()
    {
        var token = await RequestLinkAsync();

        Assert.Equal(ResetResult.Done, await _host.Auth.ResetPasswordAsync(NewPassword(token)));

        Assert.NotNull(await _host.Auth.LoginAsync(new LoginRequest { Email = "ali@mail.com", Password = "NewSecret1" }));
        Assert.Null(await _host.Auth.LoginAsync(new LoginRequest { Email = "ali@mail.com", Password = "Secret123" }));
    }

    [Fact]
    public async Task A_link_works_only_once()
    {
        var token = await RequestLinkAsync();
        await _host.Auth.ResetPasswordAsync(NewPassword(token));

        Assert.False(await _host.Auth.IsResetTokenValidAsync(token));
        Assert.Equal(ResetResult.InvalidOrExpired, await _host.Auth.ResetPasswordAsync(NewPassword(token, "Another123")));
    }

    [Fact]
    public async Task A_link_expires_after_15_minutes()
    {
        var token = await RequestLinkAsync();

        _host.Clock.Advance(TimeSpan.FromMinutes(14));
        Assert.True(await _host.Auth.IsResetTokenValidAsync(token));

        _host.Clock.Advance(TimeSpan.FromMinutes(2));
        Assert.False(await _host.Auth.IsResetTokenValidAsync(token));
        Assert.Equal(ResetResult.InvalidOrExpired, await _host.Auth.ResetPasswordAsync(NewPassword(token)));
    }

    [Fact]
    public async Task A_new_request_replaces_the_older_link()
    {
        var first = await RequestLinkAsync();
        var second = await RequestLinkAsync();

        Assert.False(await _host.Auth.IsResetTokenValidAsync(first));
        Assert.True(await _host.Auth.IsResetTokenValidAsync(second));
    }

    [Fact]
    public async Task A_made_up_token_is_refused()
    {
        Assert.False(await _host.Auth.IsResetTokenValidAsync("made-up-token"));
        Assert.Equal(ResetResult.InvalidOrExpired, await _host.Auth.ResetPasswordAsync(NewPassword("made-up-token")));
    }

    [Fact]
    public async Task Resetting_the_password_signs_out_the_old_sessions()
    {
        var before = _host.StoredUser("ali@mail.com").TokenVersion;
        var token = await RequestLinkAsync();

        await _host.Auth.ResetPasswordAsync(NewPassword(token));

        Assert.Equal(before + 1, _host.StoredUser("ali@mail.com").TokenVersion);
    }

}

public sealed class PasswordHasherTests
{
    [Fact]
    public void BCrypt_hashes_are_salted_and_never_contain_the_password()
    {
        var hasher = new BCryptPasswordHasher();

        var first = hasher.Hash("Secret123");
        var second = hasher.Hash("Secret123");

        Assert.StartsWith("$2", first);
        Assert.NotEqual(first, second);   // a new random salt each time
        Assert.DoesNotContain("Secret123", first);
        Assert.True(hasher.Verify("Secret123", first));
        Assert.False(hasher.Verify("Secret124", first));
    }
}
