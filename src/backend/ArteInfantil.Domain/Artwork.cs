namespace ArteInfantil.Domain;

public sealed class Artwork
{
    public const int TitleMaxLength = 150;
    public const int DescriptionMaxLength = 1000;

    public Artwork(Guid childProfileId, string title, string? description, DateOnly creationDate, OriginalStatus originalStatus)
    {
        if (childProfileId == Guid.Empty)
        {
            throw new ArgumentException("La obra debe pertenecer a un perfil infantil.", nameof(childProfileId));
        }

        ChildProfileId = childProfileId;
        UpdateDetails(title, description, creationDate, originalStatus);
    }

    public Guid Id { get; private set; } = Guid.NewGuid();
    public Guid ChildProfileId { get; private set; }
    public string Title { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public DateOnly CreationDate { get; private set; }
    public OriginalStatus OriginalStatus { get; private set; }

    public void UpdateDetails(string title, string? description, DateOnly creationDate, OriginalStatus originalStatus)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(title);
        var normalizedTitle = title.Trim();
        var normalizedDescription = string.IsNullOrWhiteSpace(description) ? null : description.Trim();

        ArgumentOutOfRangeException.ThrowIfGreaterThan(normalizedTitle.Length, TitleMaxLength, nameof(title));
        ArgumentOutOfRangeException.ThrowIfGreaterThan(normalizedDescription?.Length ?? 0, DescriptionMaxLength, nameof(description));

        if (!Enum.IsDefined(originalStatus))
        {
            throw new ArgumentOutOfRangeException(nameof(originalStatus), "El estado del original no es válido.");
        }

        Title = normalizedTitle;
        Description = normalizedDescription;
        CreationDate = creationDate;
        OriginalStatus = originalStatus;
    }
}
