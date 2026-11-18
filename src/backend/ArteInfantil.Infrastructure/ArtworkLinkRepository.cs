using ArteInfantil.Application;
using ArteInfantil.Domain;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace ArteInfantil.Infrastructure
{
    public sealed class ArtworkLinkRepository(FamilyDbContext db) : IArtworkLinkRepository
    {
        public async Task<IReadOnlyList<ArtworkLink>> ListAsync(Guid artworkId, CancellationToken cancellationToken)
        {
            return await db.ArtworkLinks.AsNoTracking().Where(link => link.SketchId == artworkId || link.FinishedId == artworkId)
                .OrderBy(link => link.SketchId).ThenBy(link => link.FinishedId).ToListAsync(cancellationToken);
        }

        private async Task<Guid> OwnedProfileAsync(Guid ownerId, Guid sketchId, Guid finishedId, CancellationToken cancellationToken)
        {
            List<Guid> profiles = await db.Artworks.Where(artwork => (artwork.Id == sketchId || artwork.Id == finishedId) &&
                db.ChildProfiles.Any(profile => profile.Id == artwork.ChildProfileId && profile.OwnerId == ownerId))
                .Select(artwork => artwork.ChildProfileId).ToListAsync(cancellationToken);
            return profiles.Count == 2 && profiles[0] == profiles[1] ? profiles[0] : Guid.Empty;
        }

        public async Task<ArtworkLinkResult> LinkAsync(Guid ownerId, Guid sketchId, Guid finishedId, CancellationToken cancellationToken)
        {
            if (sketchId == finishedId)
            {
                return ArtworkLinkResult.InvalidCycle;
            }

            Guid profileId = await OwnedProfileAsync(ownerId, sketchId, finishedId, cancellationToken);
            if (profileId == Guid.Empty)
            {
                return ArtworkLinkResult.NotFound;
            }

            await using IDbContextTransaction transaction = await db.Database.BeginTransactionAsync(cancellationToken);
            await ChildProfileLock.AcquireAsync(db, profileId, cancellationToken);
            if (await OwnedProfileAsync(ownerId, sketchId, finishedId, cancellationToken) != profileId)
            {
                return ArtworkLinkResult.NotFound;
            }

            List<ArtworkLink> links = await db.ArtworkLinks.AsNoTracking().Where(link =>
                db.Artworks.Any(artwork => artwork.Id == link.SketchId && artwork.ChildProfileId == profileId))
                .ToListAsync(cancellationToken);
            if (links.Any(link => link.SketchId == sketchId && link.FinishedId == finishedId))
            {
                return ArtworkLinkResult.Saved;
            }

            if (WouldCreateCycle(links, sketchId, finishedId))
            {
                return ArtworkLinkResult.InvalidCycle;
            }

            ArtworkLink entry = new(sketchId, finishedId);
            db.ArtworkLinks.Add(entry);
            try
            {
                await db.SaveChangesAsync(cancellationToken);
                await transaction.CommitAsync(cancellationToken);
                return ArtworkLinkResult.Saved;
            }
            catch (DbUpdateException exception) when (exception.InnerException is SqlException { Number: 547 })
            {
                db.Entry(entry).State = EntityState.Detached;
                return ArtworkLinkResult.NotFound;
            }
        }

        public async Task<bool> UnlinkAsync(Guid ownerId, Guid sketchId, Guid finishedId, CancellationToken cancellationToken)
        {
            Guid profileId = await OwnedProfileAsync(ownerId, sketchId, finishedId, cancellationToken);
            if (profileId == Guid.Empty)
            {
                return false;
            }

            await using IDbContextTransaction transaction = await db.Database.BeginTransactionAsync(cancellationToken);
            await ChildProfileLock.AcquireAsync(db, profileId, cancellationToken);
            if (await OwnedProfileAsync(ownerId, sketchId, finishedId, cancellationToken) != profileId)
            {
                return false;
            }

            await db.ArtworkLinks.Where(link => link.SketchId == sketchId && link.FinishedId == finishedId).ExecuteDeleteAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return true;
        }

        private static bool WouldCreateCycle(IReadOnlyList<ArtworkLink> links, Guid sketchId, Guid finishedId)
        {
            Dictionary<Guid, Guid[]> next = links.GroupBy(link => link.SketchId).ToDictionary(group => group.Key, group => group.Select(link => link.FinishedId).ToArray());
            HashSet<Guid> visited = new();
            Stack<Guid> pending = new();
            pending.Push(finishedId);
            while (pending.TryPop(out Guid current))
            {
                if (current == sketchId)
                {
                    return true;
                }

                if (visited.Add(current) && next.TryGetValue(current, out Guid[]? following))
                {
                    foreach (Guid id in following)
                    {
                        pending.Push(id);
                    }
                }
            }
            return false;
        }
    }
}
