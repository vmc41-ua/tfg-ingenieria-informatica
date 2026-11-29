using ArteInfantil.Domain;

namespace ArteInfantil.Application
{
    public interface IArtworkCollectionRepository
    {
        Task<IReadOnlyList<ArtworkCollectionSummary>> ListAsync(Guid ownerId, CancellationToken cancellationToken);
        Task<ArtworkCollection?> FindAsync(Guid ownerId, Guid collectionId, CancellationToken cancellationToken);
        Task<bool> DeleteAsync(Guid ownerId, Guid collectionId, CancellationToken cancellationToken);
        Task<bool> SetArtworkAsync(Guid ownerId, Guid collectionId, Guid artworkId, bool included, CancellationToken cancellationToken);
        Task<bool> CreateAsync(ArtworkCollection collection, IReadOnlyList<Guid> artworkIds, CancellationToken cancellationToken);
        Task<bool> SetPresentationAsync(Guid ownerId, Guid collectionId, string? dedication, Guid? coverArtworkId, CancellationToken cancellationToken);
        void Add(ArtworkCollection collection);
        Task SaveChangesAsync(CancellationToken cancellationToken);
    }

    public sealed record ArtworkCollectionSummary(Guid Id, string Name, IReadOnlyList<Guid> ArtworkIds, string? Dedication = null, Guid? CoverArtworkId = null);
}
