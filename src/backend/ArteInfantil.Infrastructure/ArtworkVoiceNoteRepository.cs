using ArteInfantil.Application;
using ArteInfantil.Domain;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace ArteInfantil.Infrastructure
{
    public sealed class ArtworkVoiceNoteRepository(FamilyDbContext db) : IArtworkVoiceNoteRepository
    {
        public Task<ArtworkVoiceNote?> FindAsync(Guid artworkId, CancellationToken cancellationToken)
        {
            return db.ArtworkVoiceNotes.AsNoTracking().SingleOrDefaultAsync(note => note.ArtworkId == artworkId, cancellationToken);
        }

        private IQueryable<ArtworkVoiceNote> OwnedNotes(Guid ownerId, Guid artworkId)
        {
            return db.ArtworkVoiceNotes.Where(note => note.ArtworkId == artworkId && db.Artworks.Any(artwork =>
                artwork.Id == note.ArtworkId && db.ChildProfiles.Any(profile => profile.Id == artwork.ChildProfileId && profile.OwnerId == ownerId)));
        }

        public async Task<bool> SaveAsync(Guid ownerId, ArtworkVoiceNote note, CancellationToken cancellationToken)
        {
            IQueryable<ArtworkVoiceNote> notes = OwnedNotes(ownerId, note.ArtworkId);
            if (await notes.ExecuteUpdateAsync(update => update.SetProperty(item => item.Content, note.Content)
                .SetProperty(item => item.DurationSeconds, note.DurationSeconds), cancellationToken) > 0)
            {
                return true;
            }

            bool ownsArtwork = await db.Artworks.AnyAsync(artwork => artwork.Id == note.ArtworkId &&
                db.ChildProfiles.Any(profile => profile.Id == artwork.ChildProfileId && profile.OwnerId == ownerId), cancellationToken);
            if (!ownsArtwork)
            {
                return false;
            }

            db.ArtworkVoiceNotes.Add(note);
            try
            {
                await db.SaveChangesAsync(cancellationToken);
                return true;
            }
            catch (DbUpdateException exception) when (exception.InnerException is SqlException { Number: 2601 or 2627 or 547 })
            {
                db.Entry(note).State = EntityState.Detached;
                return await notes.ExecuteUpdateAsync(update => update.SetProperty(item => item.Content, note.Content)
                    .SetProperty(item => item.DurationSeconds, note.DurationSeconds), cancellationToken) > 0;
            }
        }

        public async Task<bool> DeleteAsync(Guid ownerId, Guid artworkId, CancellationToken cancellationToken)
        {
            bool ownsArtwork = await db.Artworks.AnyAsync(artwork => artwork.Id == artworkId &&
                db.ChildProfiles.Any(profile => profile.Id == artwork.ChildProfileId && profile.OwnerId == ownerId), cancellationToken);
            if (!ownsArtwork)
            {
                return false;
            }

            await OwnedNotes(ownerId, artworkId).ExecuteDeleteAsync(cancellationToken);
            return true;
        }
    }
}
