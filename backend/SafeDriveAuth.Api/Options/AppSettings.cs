using System.ComponentModel.DataAnnotations;

namespace SafeDriveAuth.Api.Options;

/// <summary>Jwt section. <see cref="Key"/> is a secret: it comes from backend/.env (Jwt__Key), never from appsettings.json.</summary>
public class JwtOptions
{
    public const string Section = "Jwt";

    [Required, MinLength(32, ErrorMessage = "Jwt:Key must be at least 32 characters. Set Jwt__Key in backend/.env.")]
    public string Key { get; set; } = string.Empty;

    [Required]
    public string Issuer { get; set; } = string.Empty;

    [Required]
    public string Audience { get; set; } = string.Empty;

    [Range(5, 1440)]
    public int ExpiresMinutes { get; set; } = 60;
}

public class PasswordResetOptions
{
    public const string Section = "PasswordReset";

    /// <summary>How long a "forgot password" link works.</summary>
    [Range(1, 120)]
    public int LinkLifetimeMinutes { get; set; } = 15;
}

public class SmtpOptions
{
    public const string Section = "Smtp";

    [Required]
    public string Host { get; set; } = "localhost";

    [Range(1, 65535)]
    public int Port { get; set; } = 2525;

    public bool UseStartTls { get; set; }

    public string? Username { get; set; }

    public string? Password { get; set; }

    [Required]
    public string From { get; set; } = "SafeDrive <no-reply@safedrive.local>";
}

public class AppOptions
{
    public const string Section = "App";

    /// <summary>Where the Angular app runs; the reset link in the e-mail points there.</summary>
    [Required, Url]
    public string FrontendUrl { get; set; } = "http://localhost:4300";

    public bool SeedDemoData { get; set; }
}
