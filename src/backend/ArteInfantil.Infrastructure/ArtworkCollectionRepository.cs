using ArteInfantil.Application;
using ArteInfantil.Domain;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace ArteInfantil.Infrastructure
{
    public sealed class ArtworkCollectionRepository(FamilyDbContext db) : IArtworkCollectionRepository
    {
        public async Task<IReadOnlyList<ArtworkCollectionSummary>> ListAsync(Guid ownerId, CancellationToken cancellationToken)
        {
            IQueryable<Guid> accessibleArtworks = AccessibleArtworks(ownerId);
            List<ArtworkCollectionSummary> results = await ByOwner(ownerId).AsNoTracking()
                .OrderBy(collection => collection.Name)
                .ThenBy(collection => collection.Id)
                .Select(collection => new ArtworkCollectionSummary(collection.Id, collection.Name,
                    db.CollectionArtworks.Where(item => item.CollectionId == collection.Id && accessibleArtworks.Contains(item.ArtworkId))
                        .OrderBy(item => item.ArtworkId).Select(item => item.ArtworkId).ToArray(), collection.Dedication, collection.CoverArtworkId))
                .ToListAsync(cancellationToken);
            return results.Select(collection => collection with
            {
                CoverArtworkId = collection.CoverArtworkId is Guid cover && collection.ArtworkIds.Contains(cover)
                    ? cover : collection.ArtworkIds.Select(id => (Guid?)id).FirstOrDefault()
            }).ToArray();
        }

        public Task<ArtworkCollection?> FindAsync(Guid ownerId, Guid collectionId, CancellationToken cancellationToken)
        {
            return ByOwner(ownerId).SingleOrDefaultAsync(collection => collection.Id == collectionId, cancellationToken);
        }

        public async Task<bool> DeleteAsync(Guid ownerId, Guid collectionId, CancellationToken cancellationToken)
        {
            return await ByOwner(ownerId).Where(collection => collection.Id == collectionId)
                .ExecuteDeleteAsync(cancellationToken) > 0;
        }

        public async Task<bool> SetArtworkAsync(
            Guid ownerId, Guid collectionId, Guid artworkId, bool included, CancellationToken cancellationToken)
        {
            if (!await ByOwner(ownerId).AnyAsync(collection => collection.Id == collectionId, cancellationToken))
            {
                return false;
            }

            if (!await AccessibleArtworks(ownerId).AnyAsync(id => id == artworkId, cancellationToken))
            {
                return false;
            }

            IQueryable<CollectionArtwork> items = db.CollectionArtworks.Where(item => item.CollectionId == collectionId && item.ArtworkId == artworkId);
            if (!included)
            {
                await using IDbContextTransaction transaction = await db.Database.BeginTransactionAsync(cancellationToken);
                await items.ExecuteDeleteAsync(cancellationToken);
                await ByOwner(ownerId).Where(collection => collection.Id == collectionId && collection.CoverArtworkId == artworkId)
                    .ExecuteUpdateAsync(update => update.SetProperty(collection => collection.CoverArtworkId, (Guid?)null), cancellationToken);
                await transaction.CommitAsync(cancellationToken);
                return true;
            }

            if (await items.AnyAsync(cancellationToken))
            {
                return true;
            }

            CollectionArtwork membership = new() { CollectionId = collectionId, ArtworkId = artworkId };
            db.CollectionArtworks.Add(membership);
            try
            {
                await db.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateException exception) when (exception.InnerException is SqlException { Number: 2601 or 2627 })
            {
                db.Entry(membership).State = EntityState.Detached;
            }
            catch (DbUpdateException exception) when (exception.InnerException is SqlException { Number: 547 })
            {
                db.Entry(membership).State = EntityState.Detached;
                return false;
            }

            return true;
        }

        public async Task<bool> CreateAsync(ArtworkCollection collection, IReadOnlyList<Guid> artworkIds, CancellationToken cancellationToken)
        {
            Guid[] ids = artworkIds.Distinct().ToArray();
            await using IDbContextTransaction transaction = await db.Database.BeginTransactionAsync(cancellationToken);
            if (await AccessibleArtworks(collection.OwnerId).CountAsync(id => ids.Contains(id), cancellationToken) != ids.Length)
            {
                return false;
            }

            if (collection.CoverArtworkId is Guid cover && !ids.Contains(cover))
            {
                return false;
            }

            db.ArtworkCollections.Add(collection);
            foreach (Guid id in ids)
            {
                db.CollectionArtworks.Add(new CollectionArtwork { CollectionId = collection.Id, ArtworkId = id });
            }

            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return true;
        }

        public async Task<bool> SetPresentationAsync(Guid ownerId, Guid collectionId, string? dedication, Guid? coverArtworkId, CancellationToken cancellationToken)
        {
            ArtworkCollection? collection = await FindAsync(ownerId, collectionId, cancellationToken);
            if (collection is null)
            {
                return false;
            }

            if (coverArtworkId is Guid cover && (!await AccessibleArtworks(ownerId).ContainsAsync(cover, cancellationToken)
                || !await db.CollectionArtworks.AnyAsync(item => item.CollectionId == collectionId && item.ArtworkId == cover, cancellationToken)))
            {
                return false;
            }

            collection.SetPresentation(dedication, coverArtworkId);
            await db.SaveChangesAsync(cancellationToken);
            return true;
        }

        public void Add(ArtworkCollection collection)
        {
            db.ArtworkCollections.Add(collection);
        }

        public Task SaveChangesAsync(CancellationToken cancellationToken)
        {
            return db.SaveChangesAsync(cancellationToken);
        }

        private IQueryable<Guid> AccessibleArtworks(Guid accountId)
        {
            return from artwork in db.Artworks
                   join profile in db.ChildProfiles on artwork.ChildProfileId equals profile.Id
                   where profile.OwnerId == accountId || db.ChildProfileAccesses.Any(access =>
                       access.ProfileId == profile.Id && access.AccountId == accountId)
                   select artwork.Id;
        }

        private IQueryable<ArtworkCollection> ByOwner(Guid ownerId)
        {
            return db.ArtworkCollections.Where(collection => collection.OwnerId == ownerId);
        }
    }
}
