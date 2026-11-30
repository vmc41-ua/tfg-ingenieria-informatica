using ArteInfantil.Domain;

namespace ArteInfantil.Application
{
    public interface IArtworkRepository
    {
        Task<IReadOnlyList<ArtworkEntry>> ListAsync(Guid ownerId, CancellationToken cancellationToken);
        Task<ArtworkEntry?> FindAsync(Guid ownerId, Guid artworkId, CancellationToken cancellationToken);
        Task<ArtworkWriteResult> AddAsync(Guid ownerId, Artwork artwork, ArtworkPhoto photo, CancellationToken cancellationToken);
        Task<ArtworkWriteResult> SaveDetailsAsync(Guid ownerId, Artwork artwork, CancellationToken cancellationToken);
        Task<IReadOnlyList<ImageAnnotation>> ListAnnotationsAsync(Guid photoId, CancellationToken cancellationToken);
        Task AddAnnotationAsync(ImageAnnotation annotation, CancellationToken cancellationToken);
        Task<bool> RenameAnnotationAsync(Guid photoId, Guid annotationId, string label, CancellationToken cancellationToken);
        Task<bool> DeleteAnnotationAsync(Guid photoId, Guid annotationId, CancellationToken cancellationToken);
        Task SetFavoriteAsync(Guid ownerId, Guid artworkId, bool isFavorite, CancellationToken cancellationToken);
        Task<bool> DeleteAsync(Guid ownerId, Guid artworkId, CancellationToken cancellationToken);
        Task SaveChangesAsync(CancellationToken cancellationToken);
    }

    public sealed record ArtworkEntry(Artwork Artwork, ArtworkPhoto Photo, IReadOnlyList<string>? Labels = null, bool IsFavorite = false, bool HasVoiceNote = false);

    public enum ArtworkWriteResult { Saved, NotFound, InvalidDate, AlreadyExists }
}
