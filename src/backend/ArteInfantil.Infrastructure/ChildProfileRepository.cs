using ArteInfantil.Application;
using ArteInfantil.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace ArteInfantil.Infrastructure
{
    public sealed class ChildProfileRepository(FamilyDbContext db) : IChildProfileRepository
    {
        public async Task<IReadOnlyList<ChildProfile>> ListAsync(
            Guid ownerId, CancellationToken cancellationToken)
        {
            return await Accessible(ownerId).AsNoTracking()
                .OrderBy(profile => profile.Name)
                .ThenBy(profile => profile.Id)
                .ToListAsync(cancellationToken);
        }

        public Task<ChildProfile?> FindAsync(Guid ownerId, Guid id, CancellationToken cancellationToken)
        {
            return db.ChildProfiles.SingleOrDefaultAsync(
                profile => profile.OwnerId == ownerId && profile.Id == id, cancellationToken);
        }

        public Task<ChildProfile?> FindAccessibleAsync(Guid accountId, Guid id, CancellationToken cancellationToken)
        {
            return Accessible(accountId).AsNoTracking().SingleOrDefaultAsync(profile => profile.Id == id, cancellationToken);
        }

        private IQueryable<ChildProfile> Accessible(Guid accountId)
        {
            return db.ChildProfiles.Where(profile => profile.OwnerId == accountId ||
                db.ChildProfileAccesses.Any(access => access.ProfileId == profile.Id && access.AccountId == accountId));
        }

        public void Add(ChildProfile profile)
        {
            db.ChildProfiles.Add(profile);
        }

        public async Task<ProfileChangeResult> UpdateAsync(Guid ownerId, Guid id, string name, DateOnly birthDate, CancellationToken cancellationToken)
        {
            await using IDbContextTransaction transaction = await db.Database.BeginTransactionAsync(cancellationToken);
            await ChildProfileLock.AcquireAsync(db, id, cancellationToken);
            ChildProfile? profile = await FindAsync(ownerId, id, cancellationToken);
            if (profile is null)
            {
                return ProfileChangeResult.NotFound;
            }

            if (await db.Artworks.AnyAsync(artwork => artwork.ChildProfileId == id && artwork.CreationDate < birthDate, cancellationToken))
            {
                return ProfileChangeResult.BirthDateAfterArtwork;
            }

            profile.Update(name, birthDate);
            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return ProfileChangeResult.Saved;
        }

        public async Task<ProfileChangeResult> DeleteEmptyAsync(Guid ownerId, Guid id, CancellationToken cancellationToken)
        {
            await using IDbContextTransaction transaction = await db.Database.BeginTransactionAsync(cancellationToken);
            await ChildProfileLock.AcquireAsync(db, id, cancellationToken);
            ChildProfile? profile = await FindAsync(ownerId, id, cancellationToken);
            if (profile is null)
            {
                return ProfileChangeResult.NotFound;
            }

            if (await db.Artworks.AnyAsync(artwork => artwork.ChildProfileId == id, cancellationToken))
            {
                return ProfileChangeResult.ContainsArtworks;
            }

            db.ChildProfiles.Remove(profile);
            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return ProfileChangeResult.Saved;
        }

        public Task SaveChangesAsync(CancellationToken cancellationToken)
        {
            return db.SaveChangesAsync(cancellationToken);
        }
    }
}
