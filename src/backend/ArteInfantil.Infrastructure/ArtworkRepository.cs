using ArteInfantil.Application;
using ArteInfantil.Domain;
using Microsoft.EntityFrameworkCore;

namespace ArteInfantil.Infrastructure;

public sealed class ArtworkRepository(FamilyDbContext db) : IArtworkRepository
{
    public async Task<IReadOnlyList<ArtworkEntry>> ListAsync(Guid ownerId, CancellationToken cancellationToken)
    {
        var entries =
            from artwork in QueryByOwner(ownerId).AsNoTracking()
            join photo in db.ArtworkPhotos on artwork.Id equals photo.ArtworkId
            orderby artwork.CreationDate descending, artwork.Id
            select new ArtworkEntry(artwork, photo);

        return await entries.ToListAsync(cancellationToken);
    }

    public Task<ArtworkEntry?> FindAsync(Guid ownerId, Guid artworkId, CancellationToken cancellationToken)
    {
        var entries =
            from artwork in QueryByOwner(ownerId)
            join photo in db.ArtworkPhotos on artwork.Id equals photo.ArtworkId
            where artwork.Id == artworkId
            select new ArtworkEntry(artwork, photo);

        return entries.SingleOrDefaultAsync(cancellationToken);
    }

    public async Task<bool> AddAsync(Guid ownerId, Artwork artwork, ArtworkPhoto photo, CancellationToken cancellationToken)
    {
        if (photo.ArtworkId != artwork.Id)
        {
            throw new ArgumentException("La fotografía no está vinculada a esta obra.", nameof(photo));
        }

        var ownsProfile = await db.ChildProfiles.AnyAsync(
            profile => profile.Id == artwork.ChildProfileId && profile.OwnerId == ownerId,
            cancellationToken);

        if (!ownsProfile)
        {
            return false;
        }

        db.Artworks.Add(artwork);
        db.ArtworkPhotos.Add(photo);
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken) =>
        db.SaveChangesAsync(cancellationToken);

    private IQueryable<Artwork> QueryByOwner(Guid ownerId) =>
        from artwork in db.Artworks
        join profile in db.ChildProfiles on artwork.ChildProfileId equals profile.Id
        where profile.OwnerId == ownerId
        select artwork;
}
