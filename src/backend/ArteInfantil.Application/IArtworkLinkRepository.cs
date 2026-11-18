using ArteInfantil.Domain;

namespace ArteInfantil.Application
{
    public enum ArtworkLinkResult { Saved, NotFound, InvalidCycle }

    public interface IArtworkLinkRepository
    {
        Task<IReadOnlyList<ArtworkLink>> ListAsync(Guid artworkId, CancellationToken cancellationToken);
        Task<ArtworkLinkResult> LinkAsync(Guid ownerId, Guid sketchId, Guid finishedId, CancellationToken cancellationToken);
        Task<bool> UnlinkAsync(Guid ownerId, Guid sketchId, Guid finishedId, CancellationToken cancellationToken);
    }
}
