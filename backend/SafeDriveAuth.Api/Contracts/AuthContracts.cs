using System.ComponentModel.DataAnnotations;

namespace SafeDriveAuth.Api.Contracts;

/// <summary>The rules shared by Register and Reset password; the Angular forms use the same ones.</summary>
public static class Rules
{
    /// <summary>Something, an @, something, a dot, something; no spaces.</summary>
    public const string EmailPattern = @"^[^@\s]+@[^@\s]+\.[^@\s]+$";

    public const int PasswordMinLength = 8;

    public const int PasswordMaxLength = 100;

    public const string PhonePattern = @"^\+?[0-9]{7,15}$";
}

public sealed class RegisterRequest
{
    [Required(ErrorMessage = "Full name is required.")]
    [StringLength(100, MinimumLength = 3, ErrorMessage = "Full name must be between 3 and 100 characters.")]
    public string? FullName { get; init; }

    [Required(ErrorMessage = "Email is required.")]
    [StringLength(254, ErrorMessage = "Email is too long.")]
    [RegularExpression(Rules.EmailPattern, ErrorMessage = "Enter a valid email address.")]
    public string? Email { get; init; }

    [RegularExpression(Rules.PhonePattern, ErrorMessage = "Use 7 to 15 digits, optionally starting with +.")]
    public string? PhoneNumber { get; init; }

    [Required(ErrorMessage = "Password is required.")]
    [StringLength(Rules.PasswordMaxLength, MinimumLength = Rules.PasswordMinLength, ErrorMessage = "Password must be at least 8 characters.")]
    public string? Password { get; init; }

    [Required(ErrorMessage = "Confirm your password.")]
    [Compare(nameof(Password), ErrorMessage = "Passwords do not match.")]
    public string? ConfirmPassword { get; init; }
}

public sealed class LoginRequest
{
    [Required(ErrorMessage = "Email is required.")]
    [RegularExpression(Rules.EmailPattern, ErrorMessage = "Enter a valid email address.")]
    public string? Email { get; init; }

    [Required(ErrorMessage = "Password is required.")]
    [StringLength(Rules.PasswordMaxLength, ErrorMessage = "Password is too long.")]
    public string? Password { get; init; }
}

public sealed class ForgotPasswordRequest
{
    [Required(ErrorMessage = "Email is required.")]
    [RegularExpression(Rules.EmailPattern, ErrorMessage = "Enter a valid email address.")]
    public string? Email { get; init; }
}

public sealed class ResetPasswordRequest
{
    [Required(ErrorMessage = "The reset link is missing its token.")]
    [StringLength(200)]
    public string? Token { get; init; }

    [Required(ErrorMessage = "Password is required.")]
    [StringLength(Rules.PasswordMaxLength, MinimumLength = Rules.PasswordMinLength, ErrorMessage = "Password must be at least 8 characters.")]
    public string? Password { get; init; }

    [Required(ErrorMessage = "Confirm your password.")]
    [Compare(nameof(Password), ErrorMessage = "Passwords do not match.")]
    public string? ConfirmPassword { get; init; }
}

/// <summary>What the app shows about the signed-in user. Never contains the password hash.</summary>
public sealed record UserDto(int Id, string FullName, string Email, string? PhoneNumber);

public sealed record AuthResponse(string Token, DateTime ExpiresAt, UserDto User);

public sealed record MessageResponse(string Message);

public sealed record TripDto(int Id, string VehiclePlate, DateTime StartedAt, DateTime EndedAt, decimal DistanceKm, int Score, int EventCount);

public sealed record MyTripsResponse(IReadOnlyList<TripDto> Items, int TotalCount, decimal TotalDistanceKm, double? AverageScore);
