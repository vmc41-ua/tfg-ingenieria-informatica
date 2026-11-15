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
    public decimal CropX { get; private set; }
    public decimal CropY { get; private set; }
    public decimal CropWidth { get; private set; } = 1;
    public decimal CropHeight { get; private set; } = 1;
    public int QuarterTurns { get; private set; }

    public void Adjust(decimal x, decimal y, decimal width, decimal height, int quarterTurns)
    {
        if (x < 0 || y < 0 || width <= 0 || height <= 0 || x + width > 1 || y + height > 1 || quarterTurns is < 0 or > 3)
        {
            throw new ArgumentException("El recorte debe quedar dentro de la fotografía y el giro debe estar entre 0 y 3 cuartos de vuelta.");
        }

        CropX = x;
        CropY = y;
        CropWidth = width;
        CropHeight = height;
        QuarterTurns = quarterTurns;
    }
}
