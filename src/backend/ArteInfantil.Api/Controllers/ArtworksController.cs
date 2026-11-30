using ArteInfantil.Application;
using ArteInfantil.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SkiaSharp;
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;

namespace ArteInfantil.Api.Controllers
{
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
        public async Task<ActionResult<IReadOnlyList<ArtworkDetails>>> ListAsync(CancellationToken cancellationToken)
        {
            IReadOnlyList<ArtworkEntry> entries = await artworks.ListAsync(OwnerId, cancellationToken);
            return entries.Select(ArtworkDetails.From).ToArray();
        }

        [HttpGet("{id:guid}")]
        public async Task<ActionResult<ArtworkDetails>> GetAsync(Guid id, CancellationToken cancellationToken)
        {
            ArtworkEntry? entry = await artworks.FindAsync(OwnerId, id, cancellationToken);
            return entry is null ? NotFound() : ArtworkDetails.From(entry);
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

            if (request.Adjustment is { } adjustment)
            {
                try
                {
                    entry.Photo.Adjust(Math.Round(adjustment.X!.Value, 6), Math.Round(adjustment.Y!.Value, 6),
                        Math.Round(adjustment.Width!.Value, 6), Math.Round(adjustment.Height!.Value, 6), adjustment.QuarterTurns!.Value);
                    entry.Photo.SetColor(adjustment.Brightness, adjustment.Contrast, adjustment.Warmth, adjustment.Filter);
                }
                catch (ArgumentException exception)
                {
                    ModelState.AddModelError("Photo", exception.Message);
                    return ValidationProblem(ModelState);
                }
            }

            entry.Artwork.UpdateDetails(request.Title, request.Description, request.CreationDate!.Value, request.OriginalStatus!.Value, request.OriginalLocation, request.CreationPlace);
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
            [StringLength(Artwork.OriginalLocationMaxLength)] string? OriginalLocation,
            [StringLength(Artwork.CreationPlaceMaxLength)] string? CreationPlace,
            PhotoAdjustmentInput? Adjustment = null);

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

        [HttpGet("{id:guid}/photo")]
        public async Task<IActionResult> PhotoAsync(Guid id, CancellationToken cancellationToken, [FromQuery] bool download = false)
        {
            ArtworkEntry? entry = await artworks.FindAsync(OwnerId, id, cancellationToken);
            if (entry is null)
            {
                return NotFound();
            }

            Stream? stream = storage.OpenRead(entry.Photo.StorageKey);
            Response.Headers.CacheControl = "private, no-store";
            Response.Headers.XContentTypeOptions = "nosniff";
            if (stream is null)
            {
                return NotFound();
            }

            if (download)
            {
                string extension = entry.Photo.MediaType == "image/jpeg" ? "jpg" : "png";
                return File(stream, entry.Photo.MediaType, $"obra-{id:N}.{extension}");
            }

            return File(stream, entry.Photo.MediaType);
        }

        [HttpPut("{id:guid}/photo-adjustment")]
        public async Task<ActionResult<ArtworkDetails>> AdjustPhotoAsync(Guid id, PhotoAdjustmentInput request, CancellationToken cancellationToken)
        {
            ArtworkEntry? entry = await artworks.FindAsync(OwnerId, id, cancellationToken);
            if (entry is null || await profiles.FindAsync(OwnerId, entry.Artwork.ChildProfileId, cancellationToken) is null)
            {
                return NotFound();
            }

            try
            {
                entry.Photo.Adjust(Math.Round(request.X!.Value, 6), Math.Round(request.Y!.Value, 6),
                    Math.Round(request.Width!.Value, 6), Math.Round(request.Height!.Value, 6), request.QuarterTurns!.Value);
                entry.Photo.SetColor(request.Brightness, request.Contrast, request.Warmth, request.Filter);
            }
            catch (ArgumentException exception)
            {
                ModelState.AddModelError("Photo", exception.Message);
                return ValidationProblem(ModelState);
            }

            await artworks.SaveChangesAsync(cancellationToken);
            return ArtworkDetails.From(entry);
        }

        public sealed record PhotoAdjustmentInput(
            [Required] decimal? X, [Required] decimal? Y, [Required] decimal? Width, [Required] decimal? Height, [Required] int? QuarterTurns, [Range(-50, 50)] int Brightness = 0, [Range(-50, 50)] int Contrast = 0, [Range(-50, 50)] int Warmth = 0, [Range(0, 3)] int Filter = 0);

        public sealed record PhotoAdjustmentDetails(decimal X, decimal Y, decimal Width, decimal Height, int QuarterTurns, int Brightness, int Contrast, int Warmth, int Filter);

        [HttpGet("{id:guid}/preview")]
        public async Task<IActionResult> PreviewAsync(Guid id, CancellationToken cancellationToken)
        {
            ArtworkEntry? entry = await artworks.FindAsync(OwnerId, id, cancellationToken);
            if (entry is null)
            {
                return NotFound();
            }

            ArtworkPhoto photo = entry.Photo;
            if (photo.CropX == 0 && photo.CropY == 0 && photo.CropWidth == 1 && photo.CropHeight == 1 && photo.QuarterTurns == 0 && photo.Brightness == 0 && photo.Contrast == 0 && photo.Warmth == 0 && photo.Filter == 0)
            {
                return await PhotoAsync(id, cancellationToken);
            }

            using Stream? stream = storage.OpenRead(photo.StorageKey);
            if (stream is null)
            {
                return NotFound();
            }

            byte[]? preview = await ArteInfantil.Api.PhotoPreviewRenderer.RenderAsync(stream, photo, cancellationToken);
            Response.Headers.CacheControl = "private, no-store";
            Response.Headers.XContentTypeOptions = "nosniff";
            return preview is null ? UnprocessableEntity() : File(preview, photo.MediaType);
        }

        [HttpGet("{id:guid}/thumbnail")]
        public async Task<IActionResult> ThumbnailAsync(Guid id, CancellationToken cancellationToken)
        {
            ArtworkEntry? entry = await artworks.FindAsync(OwnerId, id, cancellationToken);
            if (entry is null)
            {
                return NotFound();
            }

            using Stream? stream = storage.OpenRead(entry.Photo.StorageKey);
            if (stream is null)
            {
                return NotFound();
            }

            byte[]? thumbnail = await ArteInfantil.Api.PhotoPreviewRenderer.RenderAsync(stream, entry.Photo, cancellationToken, maximumDimension: 720);
            Response.Headers.CacheControl = "private, no-store";
            Response.Headers.XContentTypeOptions = "nosniff";
            return thumbnail is null ? UnprocessableEntity() : File(thumbnail, entry.Photo.MediaType);
        }

        [HttpPost]
        [RequestSizeLimit(IArtworkPhotoStorage.MaxPhotoBytes + 65536)]
        [RequestFormLimits(MultipartBodyLengthLimit = IArtworkPhotoStorage.MaxPhotoBytes + 65536)]
        public async Task<ActionResult<ArtworkDetails>> CreateAsync(
            [FromForm] ArtworkUpload request, CancellationToken cancellationToken)
        {
            Guid ownerId = OwnerId;
            ChildProfile? profile = await profiles.FindAccessibleAsync(ownerId, request.ChildProfileId, cancellationToken);
            if (profile is null)
            {
                return NotFound();
            }

            if (request.UploadId == Guid.Empty)
            {
                ModelState.AddModelError(nameof(request.UploadId), "El identificador de subida no es válido.");
                return ValidationProblem(ModelState);
            }

            if (request.UploadId is { } existingId && await artworks.FindAsync(ownerId, existingId, cancellationToken) is { } existing)
            {
                return existing.Artwork.ChildProfileId == profile.Id ? ArtworkDetails.From(existing) : Conflict();
            }

            DateOnly today = DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);
            if (request.CreationDate < profile.BirthDate || request.CreationDate > today)
            {
                ModelState.AddModelError(nameof(request.CreationDate), "La fecha debe estar entre el nacimiento y hoy.");
            }

            request.CropX = Math.Round(request.CropX, 6);
            request.CropY = Math.Round(request.CropY, 6);
            request.CropWidth = Math.Round(request.CropWidth, 6);
            request.CropHeight = Math.Round(request.CropHeight, 6);
            if (request.CropX < 0 || request.CropY < 0 || request.CropWidth <= 0 || request.CropHeight <= 0 || request.CropX + request.CropWidth > 1 || request.CropY + request.CropHeight > 1 || request.QuarterTurns is < 0 or > 3)
            {
                ModelState.AddModelError("PhotoAdjustment", "El recorte debe quedar dentro de la fotografía y el giro debe ser válido.");
            }

            if (request.Photo.Length == 0 || request.Photo.Length > IArtworkPhotoStorage.MaxPhotoBytes)
            {
                ModelState.AddModelError(nameof(request.Photo), "La fotografía debe ocupar entre 1 byte y 10 MiB.");
            }

            if (!ModelState.IsValid)
            {
                return ValidationProblem(ModelState);
            }

            await using Stream upload = request.Photo.OpenReadStream();
            (string MediaType, int Width, int Height)? image = await ReadPhotoAsync(upload, cancellationToken);
            if (image is null)
            {
                ModelState.AddModelError(nameof(request.Photo), "Se admiten fotografías JPEG o PNG válidas de hasta 40 megapíxeles.");
                return ValidationProblem(ModelState);
            }

            (string? mediaType, int width, int height) = image.Value;

            Artwork artwork = new(
                profile.Id, request.Title, request.Description, request.CreationDate!.Value, request.OriginalStatus!.Value, request.OriginalLocation, request.UploadId.GetValueOrDefault(), request.CreationPlace);
            upload.Position = 0;
            string storageKey = await storage.SaveAsync(upload, mediaType, cancellationToken);
            ArtworkPhoto photo = new(artwork.Id, storageKey, mediaType, width, height);
            photo.Adjust(request.CropX, request.CropY, request.CropWidth, request.CropHeight, request.QuarterTurns);
            photo.SetColor(request.Brightness, request.Contrast, request.Warmth, request.Filter);
            ArtworkWriteResult saved;

            try
            {
                saved = await artworks.AddAsync(ownerId, artwork, photo, CancellationToken.None);
            }
            catch (TimeoutException)
            {
                storage.Delete(storageKey);
                return Problem(statusCode: 409, title: "Otro cambio del perfil sigue en curso. Inténtalo de nuevo.");
            }
            catch
            {
                storage.Delete(storageKey);
                throw;
            }

            if (saved != ArtworkWriteResult.Saved)
            {
                storage.Delete(storageKey);
                if (saved == ArtworkWriteResult.InvalidDate)
                {
                    return Problem(statusCode: 409, title: "La fecha de nacimiento ha cambiado. Revisa la fecha de la obra.");
                }

                ArtworkEntry? savedEntry = await artworks.FindAsync(ownerId, artwork.Id, CancellationToken.None);
                return savedEntry is not null && savedEntry.Artwork.ChildProfileId == profile.Id
                    ? ArtworkDetails.From(savedEntry)
                    : NotFound();
            }

            return CreatedAtAction(nameof(GetAsync), new { id = artwork.Id }, ArtworkDetails.From(new ArtworkEntry(artwork, photo)));
        }

        private static async Task<(string MediaType, int Width, int Height)?> ReadPhotoAsync(
            Stream upload, CancellationToken cancellationToken)
        {
            using MemoryStream buffer = new();
            await upload.CopyToAsync(buffer, cancellationToken);
            using SKData data = SKData.CreateCopy(buffer.ToArray());
            using SKCodec? codec = SKCodec.Create(data);
            if (codec is null || codec.EncodedFormat is not (SKEncodedImageFormat.Jpeg or SKEncodedImageFormat.Png))
            {
                return null;
            }

            int width = codec.Info.Width;
            int height = codec.Info.Height;
            if (width <= 0 || height <= 0 || (long)width * height > 40_000_000)
            {
                return null;
            }

            cancellationToken.ThrowIfCancellationRequested();
            SKImageInfo imageInfo = new(width, height, SKColorType.Rgba8888, SKAlphaType.Premul);
            using SKBitmap bitmap = new(imageInfo);
            if (codec.GetPixels(imageInfo, bitmap.GetPixels()) != SKCodecResult.Success)
            {
                return null;
            }

            string mediaType = codec.EncodedFormat == SKEncodedImageFormat.Jpeg ? "image/jpeg" : "image/png";
            return (mediaType, width, height);
        }

        public sealed class ArtworkUpload
        {
            public Guid? UploadId { get; set; }

            [ModelBinder(BinderType = typeof(InvariantDecimalModelBinder))]
            public decimal CropX { get; set; }
            [ModelBinder(BinderType = typeof(InvariantDecimalModelBinder))]
            public decimal CropY { get; set; }
            [ModelBinder(BinderType = typeof(InvariantDecimalModelBinder))]
            public decimal CropWidth { get; set; } = 1;
            [ModelBinder(BinderType = typeof(InvariantDecimalModelBinder))]
            public decimal CropHeight { get; set; } = 1;
            public int QuarterTurns { get; set; }
            [Range(-50, 50)] public int Brightness { get; set; }
            [Range(-50, 50)] public int Contrast { get; set; }
            [Range(-50, 50)] public int Warmth { get; set; }
            [Range(0, 3)] public int Filter { get; set; }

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

            [StringLength(Artwork.CreationPlaceMaxLength)]
            public string? CreationPlace { get; set; }

            [Required]
            public IFormFile Photo { get; set; } = null!;
        }

        public sealed record ArtworkDetails(
            Guid Id, Guid ChildProfileId, string Title, string? Description,
            DateOnly CreationDate, OriginalStatus OriginalStatus, string? OriginalLocation, string PhotoUrl, IReadOnlyList<string> Labels, bool IsFavorite, string PreviewUrl, PhotoAdjustmentDetails Adjustment, string? CreationPlace, bool HasVoiceNote, string ThumbnailUrl)
        {
            public static ArtworkDetails From(ArtworkEntry entry)
            {
                return new(
                entry.Artwork.Id, entry.Artwork.ChildProfileId, entry.Artwork.Title,
                entry.Artwork.Description, entry.Artwork.CreationDate, entry.Artwork.OriginalStatus, entry.Artwork.OriginalLocation,
                $"/api/artworks/{entry.Artwork.Id}/photo", entry.Labels ?? [], entry.IsFavorite,
                FormattableString.Invariant($"/api/artworks/{entry.Artwork.Id}/preview?v={entry.Photo.CropX}-{entry.Photo.CropY}-{entry.Photo.CropWidth}-{entry.Photo.CropHeight}-{entry.Photo.QuarterTurns}-{entry.Photo.Brightness}-{entry.Photo.Contrast}-{entry.Photo.Warmth}-{entry.Photo.Filter}"),
                new PhotoAdjustmentDetails(entry.Photo.CropX, entry.Photo.CropY, entry.Photo.CropWidth, entry.Photo.CropHeight, entry.Photo.QuarterTurns, entry.Photo.Brightness, entry.Photo.Contrast, entry.Photo.Warmth, entry.Photo.Filter), entry.Artwork.CreationPlace, entry.HasVoiceNote,
                FormattableString.Invariant($"/api/artworks/{entry.Artwork.Id}/thumbnail?v={entry.Photo.CropX}-{entry.Photo.CropY}-{entry.Photo.CropWidth}-{entry.Photo.CropHeight}-{entry.Photo.QuarterTurns}-{entry.Photo.Brightness}-{entry.Photo.Contrast}-{entry.Photo.Warmth}-{entry.Photo.Filter}"));
            }
        }
    }
}
