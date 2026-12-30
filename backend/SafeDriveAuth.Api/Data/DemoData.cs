using Microsoft.EntityFrameworkCore;
using SafeDriveAuth.Api.Entities;
using SafeDriveAuth.Api.Services;

namespace SafeDriveAuth.Api.Data;

/// <summary>
/// Applies the migrations and, in Development with App:SeedDemoData, adds one demo driver with a few trips so the
/// "My Trips" page has data to show. Accounts are always real database rows; nothing is hard-coded in the code paths.
/// </summary>
public static class DemoData
{
    public const string DemoEmail = "demo.driver@safedrive.local";

    public static async Task InitializeAsync(IServiceProvider services, bool seedDemoData)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Database.MigrateAsync();

        if (!seedDemoData || await db.Users.AnyAsync(u => u.Email == DemoEmail))
            return;

        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();
        var now = DateTime.UtcNow;
        var demo = new User
        {
            FullName = "Demo Driver",
            Email = DemoEmail,
            PasswordHash = hasher.Hash("Demo@12345"),
            CreatedAt = now.AddDays(-30)
        };

        (string Plate, int DaysAgo, int Hour, int Minutes, decimal Km, int Score, int Events)[] trips =
        [
            ("SD-3001", 1, 8, 35, 18.4m, 92, 1),
            ("SD-3001", 2, 17, 50, 42.7m, 74, 3),
            ("SD-1002", 4, 7, 20, 12.9m, 100, 0),
            ("SD-2003", 6, 13, 65, 63.1m, 58, 5),
            ("SD-3001", 9, 9, 40, 25.0m, 86, 2)
        ];

        foreach (var (plate, daysAgo, hour, minutes, km, score, events) in trips)
        {
            var start = now.Date.AddDays(-daysAgo).AddHours(hour);
            demo.Trips.Add(new Trip
            {
                VehiclePlate = plate,
                StartedAt = start,
                EndedAt = start.AddMinutes(minutes),
                DistanceKm = km,
                Score = score,
                EventCount = events
            });
        }

        db.Users.Add(demo);
        await db.SaveChangesAsync();
    }
}
