using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using ArteInfantil.Application;
using ArteInfantil.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SkiaSharp;

namespace ArteInfantil.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/artworks")]
public sealed class ArtworksController(
    IArtworkRepository artworks,
    IChildProfileRepository profiles,
    IArtworkPhotoStorage storage,
    TimeProvider clock) : ControllerBase
{
    private Guid OwnerId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<ArtworkDetails>>> List(CancellationToken cancellationToken)
    {
        var entries = await artworks.ListAsync(OwnerId, cancellationToken);
        return entries.Select(ArtworkDetails.From).ToArray();
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ArtworkDetails>> Get(Guid id, CancellationToken cancellationToken)
    {
        var entry = await artworks.FindAsync(OwnerId, id, cancellationToken);
        return entry is null ? NotFound() : ArtworkDetails.From(entry);
    }

    [HttpGet("{id:guid}/photo")]
    public async Task<IActionResult> Photo(Guid id, CancellationToken cancellationToken)
    {
        var entry = await artworks.FindAsync(OwnerId, id, cancellationToken);
        if (entry is null)
        {
            return NotFound();
        }

        var stream = storage.OpenRead(entry.Photo.StorageKey);
        Response.Headers.CacheControl = "private, no-store";
        Response.Headers.XContentTypeOptions = "nosniff";
        return stream is null ? NotFound() : File(stream, entry.Photo.MediaType);
    }

    [HttpPost]
    [RequestSizeLimit(IArtworkPhotoStorage.MaxPhotoBytes + 65536)]
    [RequestFormLimits(MultipartBodyLengthLimit = IArtworkPhotoStorage.MaxPhotoBytes + 65536)]
    public async Task<ActionResult<ArtworkDetails>> Create(
        [FromForm] ArtworkUpload request, CancellationToken cancellationToken)
    {
        var ownerId = OwnerId;
        var profile = await profiles.FindAsync(ownerId, request.ChildProfileId, cancellationToken);
        if (profile is null)
        {
            return NotFound();
        }

        var today = DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);
        if (request.CreationDate < profile.BirthDate || request.CreationDate > today)
        {
            ModelState.AddModelError(nameof(request.CreationDate), "La fecha debe estar entre el nacimiento y hoy.");
        }

        if (request.Photo.Length == 0 || request.Photo.Length > IArtworkPhotoStorage.MaxPhotoBytes)
        {
            ModelState.AddModelError(nameof(request.Photo), "La fotografía debe ocupar entre 1 byte y 10 MiB.");
        }

        if (!ModelState.IsValid)
        {
            return ValidationProblem(ModelState);
        }

        await using var upload = request.Photo.OpenReadStream();
        var image = await ReadPhotoAsync(upload, cancellationToken);
        if (image is null)
        {
            ModelState.AddModelError(nameof(request.Photo), "Se admiten fotografías JPEG o PNG válidas de hasta 40 megapíxeles.");
            return ValidationProblem(ModelState);
        }

        var (mediaType, width, height) = image.Value;

        var artwork = new Artwork(
            profile.Id, request.Title, request.Description, request.CreationDate!.Value, request.OriginalStatus!.Value, request.OriginalLocation);
        upload.Position = 0;
        var storageKey = await storage.SaveAsync(upload, mediaType, cancellationToken);
        var photo = new ArtworkPhoto(artwork.Id, storageKey, mediaType, width, height);
        bool saved;

        try
        {
            saved = await artworks.AddAsync(ownerId, artwork, photo, CancellationToken.None);
        }
        catch
        {
            storage.Delete(storageKey);
            throw;
        }

        if (!saved)
        {
            storage.Delete(storageKey);
            return NotFound();
        }

        return CreatedAtAction(nameof(Get), new { id = artwork.Id }, ArtworkDetails.From(new ArtworkEntry(artwork, photo)));
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        try { return await artworks.DeleteAsync(OwnerId, id, cancellationToken) ? NoContent() : NotFound(); }
        catch (TimeoutException) { return Problem(statusCode: 409, title: "Otro cambio del perfil sigue en curso. Inténtalo de nuevo."); }
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<ArtworkDetails>> UpdateAsync(
        Guid id, ArtworkUpdate request, CancellationToken cancellationToken)
    {
        Guid ownerId = OwnerId;
        ArtworkEntry? entry = await artworks.FindAsync(ownerId, id, cancellationToken);
        if (entry is null)
        {
            return NotFound();
        }

        ChildProfile? profile = await profiles.FindAsync(ownerId, entry.Artwork.ChildProfileId, cancellationToken);
        if (profile is null)
        {
            return NotFound();
        }

        DateOnly today = DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);
        if (request.CreationDate < profile.BirthDate || request.CreationDate > today)
        {
            ModelState.AddModelError(nameof(request.CreationDate), "La fecha debe estar entre el nacimiento y hoy.");
            return ValidationProblem(ModelState);
        }

        entry.Artwork.UpdateDetails(request.Title, request.Description, request.CreationDate!.Value, request.OriginalStatus!.Value, request.OriginalLocation);
        try
        {
            ArtworkWriteResult result = await artworks.SaveDetailsAsync(ownerId, entry.Artwork, cancellationToken);
            if (result == ArtworkWriteResult.NotFound)
            {
                return NotFound();
            }

            if (result == ArtworkWriteResult.InvalidDate)
            {
                return Problem(statusCode: 409, title: "La fecha de nacimiento ha cambiado. Revisa la fecha de la obra.");
            }

            return ArtworkDetails.From(entry);
        }
        catch (TimeoutException) { return Problem(statusCode: 409, title: "Otro cambio del perfil sigue en curso. Inténtalo de nuevo."); }
    }

    public sealed record ArtworkUpdate(
        [Required, StringLength(Artwork.TitleMaxLength)] string Title,
        [StringLength(Artwork.DescriptionMaxLength)] string? Description,
        [Required] DateOnly? CreationDate,
        [Required, EnumDataType(typeof(OriginalStatus))] OriginalStatus? OriginalStatus,
        [StringLength(Artwork.OriginalLocationMaxLength)] string? OriginalLocation);

    [HttpPut("{id:guid}/favorite")]
    public async Task<IActionResult> SetFavoriteAsync(Guid id, FavoriteInput request, CancellationToken cancellationToken)
    {
        Guid ownerId = OwnerId;
        if (await artworks.FindAsync(ownerId, id, cancellationToken) is null)
        {
            return NotFound();
        }

        await artworks.SetFavoriteAsync(ownerId, id, request.IsFavorite!.Value, cancellationToken);
        return NoContent();
    }

    public sealed record FavoriteInput([Required] bool? IsFavorite);

    [HttpGet("{id:guid}/annotations")]
    public async Task<ActionResult<IReadOnlyList<AnnotationDetails>>> ListAnnotationsAsync(
        Guid id, CancellationToken cancellationToken)
    {
        ArtworkEntry? entry = await artworks.FindAsync(OwnerId, id, cancellationToken);
        if (entry is null)
        {
            return NotFound();
        }

        IReadOnlyList<ImageAnnotation> annotations = await artworks.ListAnnotationsAsync(entry.Photo.Id, cancellationToken);
        return annotations.Select(AnnotationDetails.From).ToArray();
    }

    [HttpPost("{id:guid}/annotations")]
    public async Task<ActionResult<AnnotationDetails>> AddAnnotationAsync(
        Guid id, AnnotationInput request, CancellationToken cancellationToken)
    {
        ArtworkEntry? entry = await artworks.FindAsync(OwnerId, id, cancellationToken);
        if (entry is null || await profiles.FindAsync(OwnerId, entry.Artwork.ChildProfileId, cancellationToken) is null)
        {
            return NotFound();
        }

        decimal x = Math.Round(request.X, 6);
        decimal y = Math.Round(request.Y, 6);
        decimal width = Math.Round(request.Width, 6);
        decimal height = Math.Round(request.Height, 6);
        if (x < 0 || y < 0 || x >= 1 || y >= 1 ||
            width <= 0 || height <= 0 || width > 1 - x || height > 1 - y)
        {
            ModelState.AddModelError(nameof(AnnotationInput.Width), "La zona debe quedar dentro de la fotografía.");
            return ValidationProblem(ModelState);
        }

        ImageAnnotation annotation = new(entry.Photo.Id, request.Label.Trim(), x, y, width, height);
        await artworks.AddAnnotationAsync(annotation, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, AnnotationDetails.From(annotation));
    }

    [HttpPut("{id:guid}/annotations/{annotationId:guid}")]
    public async Task<IActionResult> RenameAnnotationAsync(Guid id, Guid annotationId, AnnotationLabelInput request, CancellationToken cancellationToken)
    {
        ArtworkEntry? entry = await artworks.FindAsync(OwnerId, id, cancellationToken);
        if (entry is null || await profiles.FindAsync(OwnerId, entry.Artwork.ChildProfileId, cancellationToken) is null ||
            !await artworks.RenameAnnotationAsync(entry.Photo.Id, annotationId, request.Label.Trim(), cancellationToken))
        {
            return NotFound();
        }

        return NoContent();
    }

    public sealed record AnnotationLabelInput([Required, StringLength(ImageAnnotation.LabelMaxLength)] string Label);

    [HttpDelete("{id:guid}/annotations/{annotationId:guid}")]
    public async Task<IActionResult> DeleteAnnotationAsync(Guid id, Guid annotationId, CancellationToken cancellationToken)
    {
        ArtworkEntry? entry = await artworks.FindAsync(OwnerId, id, cancellationToken);
        if (entry is null || await profiles.FindAsync(OwnerId, entry.Artwork.ChildProfileId, cancellationToken) is null || !await artworks.DeleteAnnotationAsync(entry.Photo.Id, annotationId, cancellationToken))
        {
            return NotFound();
        }

        return NoContent();
    }

    public sealed record AnnotationInput(
        [Required, StringLength(ImageAnnotation.LabelMaxLength)] string Label,
        decimal X, decimal Y, decimal Width, decimal Height);

    public sealed record AnnotationDetails(Guid Id, string Label, decimal X, decimal Y, decimal Width, decimal Height)
    {
        public static AnnotationDetails From(ImageAnnotation annotation)
        {
            return new(annotation.Id, annotation.Label, annotation.X, annotation.Y, annotation.Width, annotation.Height);
        }
    }

    private static async Task<(string MediaType, int Width, int Height)?> ReadPhotoAsync(
        Stream upload, CancellationToken cancellationToken)
    {
        using var buffer = new MemoryStream();
        await upload.CopyToAsync(buffer, cancellationToken);
        using var data = SKData.CreateCopy(buffer.ToArray());
        using var codec = SKCodec.Create(data);
        if (codec is null || codec.EncodedFormat is not (SKEncodedImageFormat.Jpeg or SKEncodedImageFormat.Png))
        {
            return null;
        }

        var width = codec.Info.Width;
        var height = codec.Info.Height;
        if (width <= 0 || height <= 0 || (long)width * height > 40_000_000)
        {
            return null;
        }

        cancellationToken.ThrowIfCancellationRequested();
        var imageInfo = new SKImageInfo(width, height, SKColorType.Rgba8888, SKAlphaType.Premul);
        using var bitmap = new SKBitmap(imageInfo);
        if (codec.GetPixels(imageInfo, bitmap.GetPixels()) != SKCodecResult.Success)
        {
            return null;
        }

        var mediaType = codec.EncodedFormat == SKEncodedImageFormat.Jpeg ? "image/jpeg" : "image/png";
        return (mediaType, width, height);
    }

    public sealed class ArtworkUpload
    {
        public Guid ChildProfileId { get; set; }

        [Required, StringLength(Artwork.TitleMaxLength)]
        public string Title { get; set; } = string.Empty;

        [StringLength(Artwork.DescriptionMaxLength)]
        public string? Description { get; set; }

        [Required]
        public DateOnly? CreationDate { get; set; }

        [Required, EnumDataType(typeof(OriginalStatus))]
        public OriginalStatus? OriginalStatus { get; set; }

        [StringLength(Artwork.OriginalLocationMaxLength)]
        public string? OriginalLocation { get; set; }

        [Required]
        public IFormFile Photo { get; set; } = null!;
    }

    public sealed record ArtworkDetails(
        Guid Id, Guid ChildProfileId, string Title, string? Description,
        DateOnly CreationDate, OriginalStatus OriginalStatus, string PhotoUrl, IReadOnlyList<string> Labels, bool IsFavorite, string? OriginalLocation)
    {
        public static ArtworkDetails From(ArtworkEntry entry) => new(
            entry.Artwork.Id, entry.Artwork.ChildProfileId, entry.Artwork.Title,
            entry.Artwork.Description, entry.Artwork.CreationDate, entry.Artwork.OriginalStatus,
            $"/api/artworks/{entry.Artwork.Id}/photo", entry.Labels, entry.IsFavorite, entry.Artwork.OriginalLocation);
    }
}
