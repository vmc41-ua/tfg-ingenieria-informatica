using ArteInfantil.Domain;

namespace ArteInfantil.Application
{
    public interface IArtworkVoiceNoteRepository
    {
        Task<ArtworkVoiceNote?> FindAsync(Guid artworkId, CancellationToken cancellationToken);
        Task<bool> SaveAsync(Guid ownerId, ArtworkVoiceNote note, CancellationToken cancellationToken);
        Task<bool> DeleteAsync(Guid ownerId, Guid artworkId, CancellationToken cancellationToken);
    }
}
