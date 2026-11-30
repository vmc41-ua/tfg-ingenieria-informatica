namespace ArteInfantil.Domain
{
    public sealed class Artwork
    {
        public const int TitleMaxLength = 150;
        public const int DescriptionMaxLength = 1000;
        public const int OriginalLocationMaxLength = 160;
        public const int CreationPlaceMaxLength = 160;

        public Artwork(Guid childProfileId, string title, string? description, DateOnly creationDate, OriginalStatus originalStatus, string? originalLocation = null, Guid id = default, string? creationPlace = null)
        {
            if (childProfileId == Guid.Empty)
            {
                throw new ArgumentException("La obra debe pertenecer a un perfil infantil.", nameof(childProfileId));
            }

            Id = id == Guid.Empty ? Guid.NewGuid() : id;
            ChildProfileId = childProfileId;
            UpdateDetails(title, description, creationDate, originalStatus, originalLocation, creationPlace);
        }

        public Guid Id { get; private set; }
        public Guid ChildProfileId { get; private set; }
        public string Title { get; private set; } = string.Empty;
        public string? Description { get; private set; }
        public DateOnly CreationDate { get; private set; }
        public OriginalStatus OriginalStatus { get; private set; }
        public string? OriginalLocation { get; private set; }
        public string? CreationPlace { get; private set; }

        public void UpdateDetails(string title, string? description, DateOnly creationDate, OriginalStatus originalStatus, string? originalLocation = null, string? creationPlace = null)
        {
            ArgumentException.ThrowIfNullOrWhiteSpace(title);
            string normalizedTitle = title.Trim();
            string? normalizedDescription = string.IsNullOrWhiteSpace(description) ? null : description.Trim();

            ArgumentOutOfRangeException.ThrowIfGreaterThan(normalizedTitle.Length, TitleMaxLength, nameof(title));
            ArgumentOutOfRangeException.ThrowIfGreaterThan(normalizedDescription?.Length ?? 0, DescriptionMaxLength, nameof(description));

            if (!Enum.IsDefined(originalStatus))
            {
                throw new ArgumentOutOfRangeException(nameof(originalStatus), "El estado del original no es válido.");
            }

            string? location = originalStatus == OriginalStatus.Kept && !string.IsNullOrWhiteSpace(originalLocation)
                ? originalLocation.Trim()
                : null;
            ArgumentOutOfRangeException.ThrowIfGreaterThan(location?.Length ?? 0, OriginalLocationMaxLength, nameof(originalLocation));

            string? place = string.IsNullOrWhiteSpace(creationPlace) ? null : creationPlace.Trim();
            ArgumentOutOfRangeException.ThrowIfGreaterThan(place?.Length ?? 0, CreationPlaceMaxLength, nameof(creationPlace));

            CreationPlace = place;
            Title = normalizedTitle;
            Description = normalizedDescription;
            CreationDate = creationDate;
            OriginalStatus = originalStatus;
            OriginalLocation = location;
        }
    }
}
