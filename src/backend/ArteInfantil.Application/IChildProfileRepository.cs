using ArteInfantil.Domain;

namespace ArteInfantil.Application;

public interface IChildProfileRepository
{
    Task<IReadOnlyList<ChildProfile>> ListAsync(Guid ownerId, CancellationToken cancellationToken);
    Task<ChildProfile?> FindAsync(Guid ownerId, Guid id, CancellationToken cancellationToken);
    void Add(ChildProfile profile);
    void Remove(ChildProfile profile);
    Task SaveChangesAsync(CancellationToken cancellationToken);
}
