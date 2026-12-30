namespace SafeDriveAuth.Api.Entities;

/// <summary>A completed trip of a driver, shown on the protected "My Trips" page.</summary>
public class Trip
{
    public int Id { get; set; }

    public int UserId { get; set; }

    public User User { get; set; } = null!;

    public string VehiclePlate { get; set; } = string.Empty;

    public DateTime StartedAt { get; set; }

    public DateTime EndedAt { get; set; }

    public decimal DistanceKm { get; set; }

    /// <summary>0 to 100, as in SafeDrive: 100 minus the penalties of the driving events.</summary>
    public int Score { get; set; }

    public int EventCount { get; set; }
}
