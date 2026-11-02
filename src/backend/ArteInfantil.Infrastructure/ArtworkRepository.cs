using ArteInfantil.Application;
using ArteInfantil.Domain;
using Microsoft.EntityFrameworkCore;

namespace ArteInfantil.Infrastructure;

public sealed class ArtworkRepository(FamilyDbContext db) : IArtworkRepository
{
    public async Task<IReadOnlyList<ArtworkEntry>> ListAsync(Guid ownerId, CancellationToken cancellationToken)
    {
        return await QueryByOwner(ownerId)
            .AsNoTracking()
            .OrderByDescending(entry => entry.Artwork.CreationDate)
            .ThenBy(entry => entry.Artwork.Id)
            .ToListAsync(cancellationToken);
    }

    public Task<ArtworkEntry?> FindAsync(Guid ownerId, Guid artworkId, CancellationToken cancellationToken) =>
        QueryByOwner(ownerId).SingleOrDefaultAsync(entry => entry.Artwork.Id == artworkId, cancellationToken);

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

    private IQueryable<ArtworkEntry> QueryByOwner(Guid ownerId) =>
        from artwork in db.Artworks
        join profile in db.ChildProfiles on artwork.ChildProfileId equals profile.Id
        join photo in db.ArtworkPhotos on artwork.Id equals photo.ArtworkId
        where profile.OwnerId == ownerId
        select new ArtworkEntry(artwork, photo);
}
