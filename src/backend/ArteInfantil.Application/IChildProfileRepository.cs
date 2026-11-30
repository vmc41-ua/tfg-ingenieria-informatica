using ArteInfantil.Domain;

namespace ArteInfantil.Application
{
    public interface IChildProfileRepository
    {
        Task<IReadOnlyList<ChildProfile>> ListAsync(Guid ownerId, CancellationToken cancellationToken);
        Task<ChildProfile?> FindAsync(Guid ownerId, Guid id, CancellationToken cancellationToken);
        Task<ChildProfile?> FindAccessibleAsync(Guid accountId, Guid id, CancellationToken cancellationToken);
        void Add(ChildProfile profile);
        Task<ProfileChangeResult> UpdateAsync(Guid ownerId, Guid id, string name, DateOnly birthDate, CancellationToken cancellationToken);
        Task<ProfileChangeResult> DeleteEmptyAsync(Guid ownerId, Guid id, CancellationToken cancellationToken);
        Task SaveChangesAsync(CancellationToken cancellationToken);
    }

    public enum ProfileChangeResult { Saved, NotFound, BirthDateAfterArtwork, ContainsArtworks }
}
