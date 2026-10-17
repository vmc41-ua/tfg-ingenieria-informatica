using ArteInfantil.Domain;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace ArteInfantil.Infrastructure;

public sealed class FamilyDbContext(DbContextOptions<FamilyDbContext> options)
    : IdentityUserContext<FamilyAccount, Guid>(options)
{
    public DbSet<ChildProfile> ChildProfiles => Set<ChildProfile>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        builder.Entity<ChildProfile>(profiles =>
        {
            profiles.Property(profile => profile.Name).HasMaxLength(100).IsRequired();
            profiles.HasOne<FamilyAccount>()
                .WithMany()
                .HasForeignKey(profile => profile.OwnerId);
        });
    }
}
