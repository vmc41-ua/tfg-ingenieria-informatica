namespace ArteInfantil.Domain
{
    public sealed class ArtworkCollection(Guid ownerId, string name)
    {
        public const int NameMaxLength = 100;

        public Guid Id { get; private set; } = Guid.NewGuid();
        public Guid OwnerId { get; private set; } = ownerId;
        public string Name { get; private set; } = name;

        public const int DedicationMaxLength = 500;
        public string? Dedication { get; private set; }
        public Guid? CoverArtworkId { get; private set; }

        public void SetPresentation(string? dedication, Guid? coverArtworkId)
        {
            Dedication = string.IsNullOrWhiteSpace(dedication) ? null : dedication.Trim();
            CoverArtworkId = coverArtworkId;
        }

        public void Rename(string name)
        {
            Name = name;
        }
    }
}
