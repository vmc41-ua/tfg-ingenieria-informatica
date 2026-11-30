using ArteInfantil.Domain;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace ArteInfantil.Infrastructure
{
    public sealed class FamilyDbContext(DbContextOptions<FamilyDbContext> options)
        : IdentityUserContext<FamilyAccount, Guid>(options)
    {
        public DbSet<AccountPortrait> AccountPortraits => Set<AccountPortrait>();
        public DbSet<ChildPortrait> ChildPortraits => Set<ChildPortrait>();

        public DbSet<ChildProfile> ChildProfiles => Set<ChildProfile>();

        public DbSet<ArtworkVoiceNote> ArtworkVoiceNotes => Set<ArtworkVoiceNote>();

        public DbSet<ArtworkLink> ArtworkLinks => Set<ArtworkLink>();

        public DbSet<Artwork> Artworks => Set<Artwork>();
        public DbSet<PendingPhotoDeletion> PendingPhotoDeletions => Set<PendingPhotoDeletion>();
        public DbSet<ArtworkPhoto> ArtworkPhotos => Set<ArtworkPhoto>();

        public DbSet<ImageAnnotation> ImageAnnotations => Set<ImageAnnotation>();

        internal DbSet<FavoriteArtwork> FavoriteArtworks => Set<FavoriteArtwork>();

        public DbSet<ArtworkCollection> ArtworkCollections => Set<ArtworkCollection>();

        internal DbSet<CollectionArtwork> CollectionArtworks => Set<CollectionArtwork>();

        internal DbSet<ChildProfileAccess> ChildProfileAccesses => Set<ChildProfileAccess>();

        internal DbSet<ChildProfileInvitation> ChildProfileInvitations => Set<ChildProfileInvitation>();

        protected override void OnModelCreating(ModelBuilder builder)
        {
            base.OnModelCreating(builder);
            builder.Entity<AccountPortrait>(photos =>
            {
                photos.HasKey(photo => photo.AccountId);
                photos.Property(photo => photo.Content).HasColumnType("varbinary(max)");
                photos.Property(photo => photo.MediaType).HasMaxLength(20);
                photos.HasOne<FamilyAccount>().WithOne().HasForeignKey<AccountPortrait>(photo => photo.AccountId).OnDelete(DeleteBehavior.Cascade);
            });
            builder.Entity<ChildPortrait>(photos =>
            {
                photos.HasKey(photo => photo.ProfileId);
                photos.Property(photo => photo.Content).HasColumnType("varbinary(max)");
                photos.Property(photo => photo.MediaType).HasMaxLength(20);
                photos.HasOne<ChildProfile>().WithOne().HasForeignKey<ChildPortrait>(photo => photo.ProfileId).OnDelete(DeleteBehavior.Cascade);
            });

            builder.Entity<FamilyAccount>()
                .Property(account => account.DisplayName)
                .HasMaxLength(FamilyAccount.DisplayNameMaxLength);

            builder.Entity<ChildProfile>(profiles =>
            {
                profiles.Property(profile => profile.Avatar).HasMaxLength(20).HasDefaultValue("initials");
                profiles.Property(profile => profile.Color).HasMaxLength(20).HasDefaultValue("lavender");
                profiles.Property(profile => profile.Name).HasMaxLength(100).IsRequired();
                profiles.HasOne<FamilyAccount>()
                    .WithMany()
                    .HasForeignKey(profile => profile.OwnerId);
            });

            builder.Entity<Artwork>(artworks =>
            {
                artworks.ToTable(table => table.HasCheckConstraint(
                    "CK_Artworks_OriginalStatus", "[OriginalStatus] IN (1, 2, 3)"));
                artworks.Property(artwork => artwork.Title).HasMaxLength(Artwork.TitleMaxLength).IsRequired();
                artworks.Property(artwork => artwork.Description).HasMaxLength(Artwork.DescriptionMaxLength);
                artworks.Property(artwork => artwork.OriginalStatus).HasConversion<byte>();
                artworks.Property(artwork => artwork.CreationPlace).HasMaxLength(Artwork.CreationPlaceMaxLength);
                artworks.Property(artwork => artwork.OriginalLocation).HasMaxLength(Artwork.OriginalLocationMaxLength);
                artworks.HasOne<ChildProfile>()
                    .WithMany()
                    .HasForeignKey(artwork => artwork.ChildProfileId)
                    .OnDelete(DeleteBehavior.Restrict);
            });

            builder.Entity<PendingPhotoDeletion>(deletions =>
            {
                deletions.HasKey(item => item.StorageKey);
                deletions.Property(item => item.StorageKey).HasMaxLength(ArtworkPhoto.StorageKeyMaxLength);
            });

            builder.Entity<ArtworkLink>(links =>
            {
                links.HasKey(link => new { link.SketchId, link.FinishedId });
                links.HasIndex(link => link.FinishedId);
                links.HasOne<Artwork>().WithMany().HasForeignKey(link => link.SketchId).OnDelete(DeleteBehavior.NoAction);
                links.HasOne<Artwork>().WithMany().HasForeignKey(link => link.FinishedId).OnDelete(DeleteBehavior.NoAction);
                links.ToTable(table => table.HasCheckConstraint("CK_ArtworkLinks_Different", "[SketchId] <> [FinishedId]"));
            });

            builder.Entity<ArtworkVoiceNote>(notes =>
            {
                notes.HasKey(note => note.ArtworkId);
                notes.Property(note => note.Content).IsRequired().HasColumnType("varbinary(max)");
                notes.Property(note => note.DurationSeconds).HasPrecision(12, 6);
                notes.HasOne<Artwork>().WithOne().HasForeignKey<ArtworkVoiceNote>(note => note.ArtworkId);
                notes.ToTable(table => table.HasCheckConstraint("CK_ArtworkVoiceNotes_Content",
                    "DATALENGTH([Content]) > 44 AND DATALENGTH([Content]) <= 10485760 AND [DurationSeconds] > 0 AND [DurationSeconds] <= 120"));
            });

            builder.Entity<ArtworkPhoto>(photos =>
            {
                photos.ToTable(table =>
                {
                    table.HasCheckConstraint("CK_ArtworkPhotos_MediaType", "[MediaType] IN ('image/jpeg', 'image/png')");
                    table.HasCheckConstraint("CK_ArtworkPhotos_Dimensions", "[PixelWidth] > 0 AND [PixelHeight] > 0");
                });

                photos.Property(photo => photo.CropX).HasPrecision(7, 6);
                photos.Property(photo => photo.CropY).HasPrecision(7, 6);
                photos.Property(photo => photo.CropWidth).HasPrecision(7, 6).HasDefaultValue(1m);
                photos.Property(photo => photo.CropHeight).HasPrecision(7, 6).HasDefaultValue(1m);
                photos.ToTable(table => table.HasCheckConstraint("CK_ArtworkPhotos_Crop",
                    "[CropX] >= 0 AND [CropY] >= 0 AND [CropWidth] > 0 AND [CropHeight] > 0 AND [CropX] + [CropWidth] <= 1 AND [CropY] + [CropHeight] <= 1 AND [QuarterTurns] BETWEEN 0 AND 3"));
                photos.Property(photo => photo.StorageKey).HasMaxLength(ArtworkPhoto.StorageKeyMaxLength).IsRequired();
                photos.Property(photo => photo.MediaType).HasMaxLength(32).IsRequired();
                photos.HasIndex(photo => photo.StorageKey).IsUnique();
                photos.HasOne<Artwork>()
                    .WithOne()
                    .HasForeignKey<ArtworkPhoto>(photo => photo.ArtworkId);
            });

            builder.Entity<ImageAnnotation>(annotations =>
            {
                annotations.ToTable(table => table.HasCheckConstraint(
                    "CK_ImageAnnotations_Bounds",
                    "[X] >= 0 AND [Y] >= 0 AND [Width] > 0 AND [Height] > 0 AND [X] + [Width] <= 1 AND [Y] + [Height] <= 1"));
                annotations.Property(annotation => annotation.Label).HasMaxLength(ImageAnnotation.LabelMaxLength).IsRequired();
                annotations.Property(annotation => annotation.X).HasPrecision(7, 6);
                annotations.Property(annotation => annotation.Y).HasPrecision(7, 6);
                annotations.Property(annotation => annotation.Width).HasPrecision(7, 6);
                annotations.Property(annotation => annotation.Height).HasPrecision(7, 6);
                annotations.HasOne<ArtworkPhoto>()
                    .WithMany()
                    .HasForeignKey(annotation => annotation.PhotoId);
            });

            builder.Entity<FavoriteArtwork>(favorites =>
            {
                favorites.HasKey(favorite => new { favorite.AccountId, favorite.ArtworkId });
                favorites.HasOne<FamilyAccount>()
                    .WithMany()
                    .HasForeignKey(favorite => favorite.AccountId)
                    .OnDelete(DeleteBehavior.NoAction);
                favorites.HasOne<Artwork>()
                    .WithMany()
                    .HasForeignKey(favorite => favorite.ArtworkId);
            });

            builder.Entity<ArtworkCollection>(collections =>
            {
                collections.Property(collection => collection.Name).HasMaxLength(ArtworkCollection.NameMaxLength).IsRequired();
                collections.Property(collection => collection.Dedication).HasMaxLength(ArtworkCollection.DedicationMaxLength);
                collections.HasOne<FamilyAccount>()
                    .WithMany()
                    .HasForeignKey(collection => collection.OwnerId);
            });

            builder.Entity<CollectionArtwork>(items =>
            {
                items.HasKey(item => new { item.CollectionId, item.ArtworkId });
                items.HasOne<ArtworkCollection>()
                    .WithMany()
                    .HasForeignKey(item => item.CollectionId);
                items.HasOne<Artwork>()
                    .WithMany()
                    .HasForeignKey(item => item.ArtworkId);
            });

            builder.Entity<ChildProfileAccess>(access =>
            {
                access.HasKey(item => new { item.ProfileId, item.AccountId });
                access.HasOne<ChildProfile>().WithMany().HasForeignKey(item => item.ProfileId);
                access.HasOne<FamilyAccount>().WithMany().HasForeignKey(item => item.AccountId)
                    .OnDelete(DeleteBehavior.NoAction);
            });

            builder.Entity<ChildProfileInvitation>(invitations =>
            {
                invitations.HasKey(invitation => invitation.CodeHash);
                invitations.Property(invitation => invitation.CodeHash).HasMaxLength(64).IsUnicode(false);
                invitations.HasOne<ChildProfile>().WithMany().HasForeignKey(invitation => invitation.ProfileId);
            });
        }
    }
}
