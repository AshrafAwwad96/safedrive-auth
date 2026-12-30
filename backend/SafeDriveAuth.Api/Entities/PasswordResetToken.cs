namespace SafeDriveAuth.Api.Entities;

/// <summary>
/// One "forgot password" link. Only the SHA-256 hash of the token is stored, so a copy of the database cannot be
/// used to reset anyone's password. A link works once (<see cref="UsedAt"/>) and only until <see cref="ExpiresAt"/>.
/// </summary>
public class PasswordResetToken
{
    public int Id { get; set; }

    public int UserId { get; set; }

    public User User { get; set; } = null!;

    /// <summary>Hex SHA-256 of the token sent in the link.</summary>
    public string TokenHash { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }

    public DateTime ExpiresAt { get; set; }

    /// <summary>Set when the link was used, or replaced by a newer request.</summary>
    public DateTime? UsedAt { get; set; }
}
