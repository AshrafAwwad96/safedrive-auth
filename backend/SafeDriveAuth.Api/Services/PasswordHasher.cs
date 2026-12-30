namespace SafeDriveAuth.Api.Services;

public interface IPasswordHasher
{
    string Hash(string password);

    bool Verify(string password, string hash);
}

/// <summary>
/// BCrypt with a work factor of 12: each hash has its own random salt and takes about a quarter of a second, which
/// makes guessing passwords from a stolen database slow. The plain password is never stored or returned.
/// </summary>
public sealed class BCryptPasswordHasher : IPasswordHasher
{
    private const int WorkFactor = 12;

    public string Hash(string password) => BCrypt.Net.BCrypt.HashPassword(password, WorkFactor);

    public bool Verify(string password, string hash) => BCrypt.Net.BCrypt.Verify(password, hash);
}
