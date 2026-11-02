using ArteInfantil.Domain;

namespace ArteInfantil.Application;

public interface IArtworkRepository
{
    Task<IReadOnlyList<ArtworkEntry>> ListAsync(Guid ownerId, CancellationToken cancellationToken);
    Task<ArtworkEntry?> FindAsync(Guid ownerId, Guid artworkId, CancellationToken cancellationToken);
    Task<bool> AddAsync(Guid ownerId, Artwork artwork, ArtworkPhoto photo, CancellationToken cancellationToken);
    Task SaveChangesAsync(CancellationToken cancellationToken);
}

public sealed record ArtworkEntry(Artwork Artwork, ArtworkPhoto Photo);
