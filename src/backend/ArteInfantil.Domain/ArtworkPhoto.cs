namespace ArteInfantil.Domain;

public sealed class ArtworkPhoto
{
    public const int StorageKeyMaxLength = 256;

    public ArtworkPhoto(Guid artworkId, string storageKey, string mediaType, int pixelWidth, int pixelHeight)
    {
        if (artworkId == Guid.Empty)
        {
            throw new ArgumentException("La fotografía debe pertenecer a una obra.", nameof(artworkId));
        }

        ArgumentException.ThrowIfNullOrWhiteSpace(storageKey);
        ArgumentOutOfRangeException.ThrowIfGreaterThan(storageKey.Length, StorageKeyMaxLength, nameof(storageKey));
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(pixelWidth);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(pixelHeight);

        if (mediaType is not ("image/jpeg" or "image/png"))
        {
            throw new ArgumentException("La fotografía debe ser JPEG o PNG.", nameof(mediaType));
        }

        ArtworkId = artworkId;
        StorageKey = storageKey;
        MediaType = mediaType;
        PixelWidth = pixelWidth;
        PixelHeight = pixelHeight;
    }

    public Guid Id { get; private set; } = Guid.NewGuid();
    public Guid ArtworkId { get; private set; }
    public string StorageKey { get; private set; }
    public string MediaType { get; private set; }
    public int PixelWidth { get; private set; }
    public int PixelHeight { get; private set; }
}
