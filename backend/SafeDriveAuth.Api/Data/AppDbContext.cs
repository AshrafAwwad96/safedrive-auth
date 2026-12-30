using Microsoft.EntityFrameworkCore;
using SafeDriveAuth.Api.Entities;

namespace SafeDriveAuth.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();

    public DbSet<PasswordResetToken> PasswordResetTokens => Set<PasswordResetToken>();

    public DbSet<Trip> Trips => Set<Trip>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<User>(user =>
        {
            user.Property(u => u.FullName).HasMaxLength(100).IsRequired();
            user.Property(u => u.Email).HasMaxLength(254).IsRequired();
            user.HasIndex(u => u.Email).IsUnique();   // the database also refuses a second account with the same e-mail
            user.Property(u => u.PhoneNumber).HasMaxLength(20);
            user.Property(u => u.PasswordHash).HasMaxLength(100).IsRequired();
        });

        modelBuilder.Entity<PasswordResetToken>(token =>
        {
            token.Property(t => t.TokenHash).HasMaxLength(64).IsRequired();
            token.HasIndex(t => t.TokenHash).IsUnique();
            token.HasOne(t => t.User).WithMany().HasForeignKey(t => t.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Trip>(trip =>
        {
            trip.Property(t => t.VehiclePlate).HasMaxLength(20).IsRequired();
            trip.Property(t => t.DistanceKm).HasPrecision(8, 2);
            trip.HasIndex(t => new { t.UserId, t.StartedAt });
            trip.HasOne(t => t.User).WithMany(u => u.Trips).HasForeignKey(t => t.UserId).OnDelete(DeleteBehavior.Cascade);
        });
    }
}
