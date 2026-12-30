using System.Security.Claims;
using Microsoft.IdentityModel.JsonWebTokens;

namespace SafeDriveAuth.Api.Controllers;

internal static class ClaimsExtensions
{
    /// <summary>The user id from the "sub" claim of the validated JWT.</summary>
    public static int UserId(this ClaimsPrincipal user) =>
        int.Parse(user.FindFirstValue(JwtRegisteredClaimNames.Sub)
            ?? throw new InvalidOperationException("The token has no subject."));
}
