using ArteInfantil.Application;
using ArteInfantil.Domain;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace ArteInfantil.Infrastructure
{
    public sealed class ArtworkRepository(FamilyDbContext db) : IArtworkRepository
    {
        public async Task<IReadOnlyList<ArtworkEntry>> ListAsync(Guid ownerId, CancellationToken cancellationToken)
        {
            List<ArtworkEntry> entries = await (
                from artwork in QueryByOwner(ownerId).AsNoTracking()
                join photo in db.ArtworkPhotos on artwork.Id equals photo.ArtworkId
                select new ArtworkEntry(artwork, photo, null, db.FavoriteArtworks.Any(favorite =>
                    favorite.AccountId == ownerId && favorite.ArtworkId == artwork.Id),
                    db.ArtworkVoiceNotes.Any(note => note.ArtworkId == artwork.Id)))
                .ToListAsync(cancellationToken);

            if (entries.Count == 0)
            {
                return entries;
            }

            // La lectura separada evita multiplicar las filas de cada obra por sus etiquetas.
            Guid[] photoIds = entries.Select(entry => entry.Photo.Id).ToArray();
            var annotations = await db.ImageAnnotations.AsNoTracking()
                .Where(annotation => photoIds.Contains(annotation.PhotoId))
                .Select(annotation => new { annotation.PhotoId, annotation.Label })
                .ToListAsync(cancellationToken);
            ILookup<Guid, string> labels = annotations.ToLookup(annotation => annotation.PhotoId, annotation => annotation.Label);

            return entries.Select(entry => entry with { Labels = labels[entry.Photo.Id].ToArray() })
                .OrderByDescending(entry => entry.Artwork.CreationDate).ThenBy(entry => entry.Artwork.Id).ToArray();
        }

        public Task<ArtworkEntry?> FindAsync(Guid ownerId, Guid artworkId, CancellationToken cancellationToken)
        {
            IQueryable<ArtworkEntry> entries =
                from artwork in QueryByOwner(ownerId)
                join photo in db.ArtworkPhotos on artwork.Id equals photo.ArtworkId
                where artwork.Id == artworkId
                select new ArtworkEntry(artwork, photo, db.ImageAnnotations
                    .Where(annotation => annotation.PhotoId == photo.Id)
                    .Select(annotation => annotation.Label)
                    .ToArray(), db.FavoriteArtworks.Any(favorite =>
                        favorite.AccountId == ownerId && favorite.ArtworkId == artwork.Id), db.ArtworkVoiceNotes.Any(note => note.ArtworkId == artwork.Id));

            return entries.SingleOrDefaultAsync(cancellationToken);
        }

        public async Task<ArtworkWriteResult> AddAsync(Guid ownerId, Artwork artwork, ArtworkPhoto photo, CancellationToken cancellationToken)
        {
            if (photo.ArtworkId != artwork.Id)
            {
                throw new ArgumentException("La fotografía no está vinculada a esta obra.", nameof(photo));
            }

            await using IDbContextTransaction transaction = await db.Database.BeginTransactionAsync(cancellationToken);
            await ChildProfileLock.AcquireAsync(db, artwork.ChildProfileId, cancellationToken);
            ChildProfile? profile = await db.ChildProfiles.AsNoTracking().SingleOrDefaultAsync(
                profile => profile.Id == artwork.ChildProfileId && (profile.OwnerId == ownerId ||
                    db.ChildProfileAccesses.Any(access => access.ProfileId == profile.Id && access.AccountId == ownerId)), cancellationToken);
            if (profile is null)
            {
                return ArtworkWriteResult.NotFound;
            }

            if (artwork.CreationDate < profile.BirthDate)
            {
                return ArtworkWriteResult.InvalidDate;
            }

            db.Artworks.Add(artwork);
            db.ArtworkPhotos.Add(photo);
            try
            {
                await db.SaveChangesAsync(cancellationToken);
                await transaction.CommitAsync(cancellationToken);
                return ArtworkWriteResult.Saved;
            }
            catch (DbUpdateException exception) when (exception.InnerException is SqlException { Number: 2601 or 2627 })
            {
                db.Entry(artwork).State = EntityState.Detached;
                db.Entry(photo).State = EntityState.Detached;
                return ArtworkWriteResult.AlreadyExists;
            }
        }

        public async Task<ArtworkWriteResult> SaveDetailsAsync(Guid ownerId, Artwork artwork, CancellationToken cancellationToken)
        {
            await using IDbContextTransaction transaction = await db.Database.BeginTransactionAsync(cancellationToken);
            await ChildProfileLock.AcquireAsync(db, artwork.ChildProfileId, cancellationToken);
            ChildProfile? profile = await db.ChildProfiles.AsNoTracking().SingleOrDefaultAsync(
                profile => profile.Id == artwork.ChildProfileId && profile.OwnerId == ownerId, cancellationToken);
            if (profile is null || !await db.Artworks.AsNoTracking().AnyAsync(item => item.Id == artwork.Id, cancellationToken))
            {
                return ArtworkWriteResult.NotFound;
            }

            if (artwork.CreationDate < profile.BirthDate)
            {
                return ArtworkWriteResult.InvalidDate;
            }

            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return ArtworkWriteResult.Saved;
        }

        public async Task<IReadOnlyList<ImageAnnotation>> ListAnnotationsAsync(Guid photoId, CancellationToken cancellationToken)
        {
            return await db.ImageAnnotations.AsNoTracking()
                .Where(annotation => annotation.PhotoId == photoId)
                .OrderBy(annotation => annotation.Label)
                .ThenBy(annotation => annotation.Id)
                .ToListAsync(cancellationToken);
        }

        public async Task AddAnnotationAsync(ImageAnnotation annotation, CancellationToken cancellationToken)
        {
            db.ImageAnnotations.Add(annotation);
            await db.SaveChangesAsync(cancellationToken);
        }

        public async Task<bool> RenameAnnotationAsync(Guid photoId, Guid annotationId, string label, CancellationToken cancellationToken)
        {
            return await db.ImageAnnotations.Where(annotation => annotation.PhotoId == photoId && annotation.Id == annotationId)
                .ExecuteUpdateAsync(update => update.SetProperty(annotation => annotation.Label, label), cancellationToken) > 0;
        }

        public async Task<bool> DeleteAnnotationAsync(Guid photoId, Guid annotationId, CancellationToken cancellationToken)
        {
            return await db.ImageAnnotations
                .Where(annotation => annotation.PhotoId == photoId && annotation.Id == annotationId)
                .ExecuteDeleteAsync(cancellationToken) > 0;
        }

        public async Task SetFavoriteAsync(Guid ownerId, Guid artworkId, bool isFavorite, CancellationToken cancellationToken)
        {
            IQueryable<FavoriteArtwork> favorites = db.FavoriteArtworks.Where(item => item.AccountId == ownerId && item.ArtworkId == artworkId);
            if (!isFavorite)
            {
                await favorites.ExecuteDeleteAsync(cancellationToken);
                return;
            }

            if (await favorites.AnyAsync(cancellationToken))
            {
                return;
            }

            FavoriteArtwork favorite = new() { AccountId = ownerId, ArtworkId = artworkId };
            db.FavoriteArtworks.Add(favorite);
            try
            {
                await db.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateException exception) when (exception.InnerException is SqlException { Number: 2601 or 2627 })
            {
                db.Entry(favorite).State = EntityState.Detached;
            }
        }

        public async Task<bool> DeleteAsync(Guid ownerId, Guid artworkId, CancellationToken cancellationToken)
        {
            await using IDbContextTransaction transaction = await db.Database.BeginTransactionAsync(cancellationToken);
            IQueryable<Artwork> ownedArtwork = db.Artworks.Where(artwork => artwork.Id == artworkId &&
                db.ChildProfiles.Any(profile => profile.Id == artwork.ChildProfileId && profile.OwnerId == ownerId));
            Guid profileId = await ownedArtwork.Select(artwork => artwork.ChildProfileId).SingleOrDefaultAsync(cancellationToken);
            if (profileId == Guid.Empty)
            {
                return false;
            }

            await ChildProfileLock.AcquireAsync(db, profileId, cancellationToken);
            string? storageKey = await db.ArtworkPhotos
                .Where(photo => ownedArtwork.Any(artwork => artwork.Id == photo.ArtworkId))
                .Select(photo => photo.StorageKey)
                .SingleOrDefaultAsync(cancellationToken);

            if (storageKey is null)
            {
                return false;
            }

            await db.ArtworkLinks.Where(link => link.SketchId == artworkId || link.FinishedId == artworkId).ExecuteDeleteAsync(cancellationToken);
            if (await ownedArtwork.ExecuteDeleteAsync(cancellationToken) == 0)
            {
                return false;
            }

            db.PendingPhotoDeletions.Add(new PendingPhotoDeletion { StorageKey = storageKey });
            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return true;
        }

        public Task SaveChangesAsync(CancellationToken cancellationToken)
        {
            return db.SaveChangesAsync(cancellationToken);
        }

        private IQueryable<Artwork> QueryByOwner(Guid ownerId)
        {
            return from artwork in db.Artworks
                   join profile in db.ChildProfiles on artwork.ChildProfileId equals profile.Id
                   where profile.OwnerId == ownerId ||
                       db.ChildProfileAccesses.Any(access => access.ProfileId == profile.Id && access.AccountId == ownerId)
                   select artwork;
        }
    }
}
