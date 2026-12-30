namespace SafeDriveAuth.Api.Entities;

/// <summary>A driver account. The password is only ever stored as a BCrypt hash.</summary>
public class User
{
    public int Id { get; set; }

    public string FullName { get; set; } = string.Empty;

    /// <summary>Stored trimmed and in lower case, so "Ali@Mail.com" and "ali@mail.com" are the same account.</summary>
    public string Email { get; set; } = string.Empty;

    public string? PhoneNumber { get; set; }

    public string PasswordHash { get; set; } = string.Empty;

    /// <summary>
    /// Written into every JWT. Logging out or resetting the password increases it, so every token issued
    /// before stops working at once (checked on each request), not only when it expires.
    /// </summary>
    public int TokenVersion { get; set; }

    public DateTime CreatedAt { get; set; }

    public ICollection<Trip> Trips { get; set; } = new List<Trip>();
}
