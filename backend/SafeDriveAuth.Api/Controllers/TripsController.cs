using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SafeDriveAuth.Api.Contracts;
using SafeDriveAuth.Api.Data;

namespace SafeDriveAuth.Api.Controllers;

/// <summary>The data behind the protected "My Trips" page. Without a valid token the answer is 401.</summary>
[ApiController]
[Authorize]
[Route("api/trips")]
[Produces("application/json")]
public sealed class TripsController(AppDbContext db) : ControllerBase
{
    /// <summary>The signed-in driver's trips, newest first. Another driver's trips are never returned.</summary>
    [HttpGet("mine")]
    [ProducesResponseType<MyTripsResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    public async Task<MyTripsResponse> Mine(CancellationToken cancellationToken)
    {
        var userId = User.UserId();
        var trips = await db.Trips
            .AsNoTracking()
            .Where(t => t.UserId == userId)
            .OrderByDescending(t => t.StartedAt)
            .Select(t => new TripDto(t.Id, t.VehiclePlate, t.StartedAt, t.EndedAt, t.DistanceKm, t.Score, t.EventCount))
            .ToListAsync(cancellationToken);

        return new MyTripsResponse(
            trips,
            trips.Count,
            trips.Sum(t => t.DistanceKm),
            trips.Count == 0 ? null : Math.Round(trips.Average(t => t.Score), 1));
    }
}
