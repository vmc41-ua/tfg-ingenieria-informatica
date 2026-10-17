using ArteInfantil.Application;
using ArteInfantil.Domain;
using Microsoft.EntityFrameworkCore;

namespace ArteInfantil.Infrastructure;

public sealed class ChildProfileRepository(FamilyDbContext db) : IChildProfileRepository
{
    public async Task<IReadOnlyList<ChildProfile>> ListAsync(
        Guid ownerId, CancellationToken cancellationToken)
    {
        return await db.ChildProfiles.AsNoTracking()
            .Where(profile => profile.OwnerId == ownerId)
            .OrderBy(profile => profile.Name)
            .ThenBy(profile => profile.Id)
            .ToListAsync(cancellationToken);
    }

    public Task<ChildProfile?> FindAsync(Guid ownerId, Guid id, CancellationToken cancellationToken)
    {
        return db.ChildProfiles.SingleOrDefaultAsync(
            profile => profile.OwnerId == ownerId && profile.Id == id, cancellationToken);
    }

    public void Add(ChildProfile profile) => db.ChildProfiles.Add(profile);

    public void Remove(ChildProfile profile) => db.ChildProfiles.Remove(profile);

    public Task SaveChangesAsync(CancellationToken cancellationToken) =>
        db.SaveChangesAsync(cancellationToken);
}
