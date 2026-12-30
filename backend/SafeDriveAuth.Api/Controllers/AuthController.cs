using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SafeDriveAuth.Api.Contracts;
using SafeDriveAuth.Api.Services;

namespace SafeDriveAuth.Api.Controllers;

/// <summary>Register, login, logout and the forgot / reset password flow.</summary>
[ApiController]
[Route("api/auth")]
[Produces("application/json")]
public sealed class AuthController(AuthService auth) : ControllerBase
{
    public const string InvalidCredentials = "Invalid email or password.";

    public const string ResetLinkInvalid = "This reset link is invalid or has expired. Request a new one.";

    public const string ResetEmailSent =
        "If an account exists for this email, we have sent a link to reset the password. It expires in 15 minutes.";

    /// <summary>Creates a driver account. The password is stored only as a BCrypt hash.</summary>
    /// <response code="201">Account created; the app sends the user to the Login page.</response>
    /// <response code="400">A field is missing or invalid (errors are listed per field).</response>
    /// <response code="409">The email is already registered.</response>
    [AllowAnonymous]
    [EnableRateLimiting(Program.AuthRateLimit)]
    [HttpPost("register")]
    [ProducesResponseType<MessageResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Register(RegisterRequest request, CancellationToken cancellationToken)
    {
        if (await auth.RegisterAsync(request, cancellationToken) == RegisterResult.DuplicateEmail)
        {
            const string message = "An account with this email already exists.";
            return Conflict(new ValidationProblemDetails(new Dictionary<string, string[]> { ["email"] = [message] })
            {
                Status = StatusCodes.Status409Conflict,
                Title = "Email already registered",
                Detail = message
            });
        }

        return StatusCode(StatusCodes.Status201Created, new MessageResponse("Your account was created. Log in to continue."));
    }

    /// <summary>Checks the email and password against the database and returns a JWT.</summary>
    /// <response code="200">Signed in: the token, its expiry and the user.</response>
    /// <response code="401">"Invalid email or password." for a wrong email and a wrong password alike.</response>
    [AllowAnonymous]
    [EnableRateLimiting(Program.AuthRateLimit)]
    [HttpPost("login")]
    [ProducesResponseType<AuthResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Login(LoginRequest request, CancellationToken cancellationToken)
    {
        var result = await auth.LoginAsync(request, cancellationToken);
        return result is null
            ? Problem(statusCode: StatusCodes.Status401Unauthorized, title: "Unauthorized", detail: InvalidCredentials)
            : Ok(result);
    }

    /// <summary>The signed-in user (the app calls it after a page refresh).</summary>
    /// <response code="401">No token, an expired token, or a token from a session that has ended.</response>
    [Authorize]
    [HttpGet("me")]
    [ProducesResponseType<UserDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Me(CancellationToken cancellationToken)
    {
        var user = await auth.GetUserAsync(User.UserId(), cancellationToken);
        return user is null ? Unauthorized() : Ok(user);
    }

    /// <summary>Ends the session on the server: the current token, and any other of this user, stops working.</summary>
    [Authorize]
    [HttpPost("logout")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Logout(CancellationToken cancellationToken)
    {
        await auth.LogoutAsync(User.UserId(), cancellationToken);
        return NoContent();
    }

    /// <summary>Sends a one-time reset link (15 minutes) when the email has an account; the answer is the same either way.</summary>
    [AllowAnonymous]
    [EnableRateLimiting(Program.AuthRateLimit)]
    [HttpPost("forgot-password")]
    [ProducesResponseType<MessageResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ForgotPassword(ForgotPasswordRequest request, CancellationToken cancellationToken)
    {
        await auth.RequestPasswordResetAsync(request.Email!, cancellationToken);
        return Ok(new MessageResponse(ResetEmailSent));
    }

    /// <summary>Lets the reset page tell the user straight away when a link is invalid, used or expired.</summary>
    [AllowAnonymous]
    [HttpGet("reset-password/validate")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ValidateResetToken([FromQuery] string? token, CancellationToken cancellationToken) =>
        await auth.IsResetTokenValidAsync(token ?? string.Empty, cancellationToken)
            ? NoContent()
            : Problem(statusCode: StatusCodes.Status400BadRequest, title: "Invalid reset link", detail: ResetLinkInvalid);

    /// <summary>Sets the new password (same rules as Register) and uses up the link.</summary>
    [AllowAnonymous]
    [EnableRateLimiting(Program.AuthRateLimit)]
    [HttpPost("reset-password")]
    [ProducesResponseType<MessageResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ResetPassword(ResetPasswordRequest request, CancellationToken cancellationToken) =>
        await auth.ResetPasswordAsync(request, cancellationToken) == ResetResult.Done
            ? Ok(new MessageResponse("Your password was changed. Log in with your new password."))
            : Problem(statusCode: StatusCodes.Status400BadRequest, title: "Invalid reset link", detail: ResetLinkInvalid);
}
