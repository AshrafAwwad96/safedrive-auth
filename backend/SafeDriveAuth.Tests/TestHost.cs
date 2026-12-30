using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using SafeDriveAuth.Api.Data;
using SafeDriveAuth.Api.Email;
using SafeDriveAuth.Api.Entities;
using SafeDriveAuth.Api.Options;
using SafeDriveAuth.Api.Services;
using Opt = Microsoft.Extensions.Options.Options;

namespace SafeDriveAuth.Tests;

/// <summary>An AuthService on an in-memory SQLite database (real SQL and a real unique index) with a clock we control.</summary>
public sealed class TestHost : IDisposable
{
    private readonly SqliteConnection _connection = new("DataSource=:memory:");

    public TestHost()
    {
        _connection.Open();
        Db = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseSqlite(_connection).Options);
        Db.Database.EnsureCreated();

        var jwt = new JwtOptions
        {
            Key = "test-signing-key-that-is-long-enough-1234567890",
            Issuer = "SafeDriveAuth",
            Audience = "SafeDriveAuth.Web",
            ExpiresMinutes = 60
        };
        Tokens = new TokenService(Opt.Create(jwt), Clock);
        Auth = new AuthService(
            Db,
            Hasher,
            Tokens,
            Mail,
            Clock,
            Opt.Create(new PasswordResetOptions { LinkLifetimeMinutes = 15 }),
            Opt.Create(new AppOptions { FrontendUrl = "http://localhost:4300" }),
            NullLogger<AuthService>.Instance);
    }

    public AppDbContext Db { get; }

    public FakeClock Clock { get; } = new(new DateTimeOffset(2026, 12, 30, 9, 0, 0, TimeSpan.Zero));

    public FakeHasher Hasher { get; } = new();

    public RecordingEmailSender Mail { get; } = new();

    public TokenService Tokens { get; }

    public AuthService Auth { get; }

    /// <summary>Reads the user back from a fresh query, not from the change tracker.</summary>
    public User StoredUser(string email) => Db.Users.AsNoTracking().Single(u => u.Email == email);

    public void Dispose()
    {
        Db.Dispose();
        _connection.Dispose();
    }
}

public sealed class FakeClock(DateTimeOffset now) : TimeProvider
{
    private DateTimeOffset _now = now;

    public override DateTimeOffset GetUtcNow() => _now;

    public void Advance(TimeSpan by) => _now = _now.Add(by);
}

/// <summary>Cheap stand-in for BCrypt so the tests stay fast; BCrypt itself is tested in PasswordHasherTests.</summary>
public sealed class FakeHasher : IPasswordHasher
{
    public string Hash(string password) => "hashed:" + new string(password.Reverse().ToArray());

    public bool Verify(string password, string hash) => hash == Hash(password);
}

public sealed class RecordingEmailSender : IEmailSender
{
    public List<(string To, string Subject, string Html, string Text)> Sent { get; } = [];

    public Task SendAsync(string toName, string toEmail, string subject, string htmlBody, string textBody, CancellationToken cancellationToken = default)
    {
        Sent.Add((toEmail, subject, htmlBody, textBody));
        return Task.CompletedTask;
    }
}
