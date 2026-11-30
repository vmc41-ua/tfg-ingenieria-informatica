using ArteInfantil.Application;
using ArteInfantil.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;

namespace ArteInfantil.Api.Controllers
{
    [ApiController]
    [Authorize]
    [Route("api/collections")]
    public sealed class CollectionsController(IArtworkCollectionRepository collections, ICollectionArchiveExporter archives) : ControllerBase
    {
        private Guid OwnerId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        [HttpGet]
        public Task<IReadOnlyList<ArtworkCollectionSummary>> List(CancellationToken cancellationToken)
        {
            return collections.ListAsync(OwnerId, cancellationToken);
        }

        [HttpPost]
        public async Task<ActionResult<ArtworkCollectionSummary>> CreateAsync(CollectionInput request, CancellationToken cancellationToken)
        {
            ArtworkCollection collection = new(OwnerId, request.Name.Trim());
            Guid[] ids = (request.ArtworkIds ?? []).Distinct().ToArray();
            collection.SetPresentation(request.Dedication, request.CoverArtworkId);
            if (!await collections.CreateAsync(collection, ids, cancellationToken))
            {
                return ValidationProblem(new ValidationProblemDetails(new Dictionary<string, string[]> { ["artworkIds"] = ["Revisa las obras seleccionadas y la portada. Puede que alguna ya no esté disponible."] }));
            }

            ArtworkCollectionSummary saved = (await collections.ListAsync(OwnerId, cancellationToken)).Single(item => item.Id == collection.Id);
            return StatusCode(StatusCodes.Status201Created, saved);
        }

        [HttpPut("{id:guid}")]
        public async Task<IActionResult> RenameAsync(Guid id, CollectionInput request, CancellationToken cancellationToken)
        {
            ArtworkCollection? collection = await collections.FindAsync(OwnerId, id, cancellationToken);
            if (collection is null)
            {
                return NotFound();
            }

            collection.Rename(request.Name.Trim());
            await collections.SaveChangesAsync(cancellationToken);
            return NoContent();
        }

        [HttpPut("{id:guid}/presentation")]
        public async Task<IActionResult> SetPresentationAsync(Guid id, PresentationInput request, CancellationToken cancellationToken)
        {
            return await collections.SetPresentationAsync(OwnerId, id, request.Dedication, request.CoverArtworkId, cancellationToken)
                ? NoContent() : NotFound();
        }

        [HttpDelete("{id:guid}")]
        public async Task<IActionResult> DeleteAsync(Guid id, CancellationToken cancellationToken)
        {
            return await collections.DeleteAsync(OwnerId, id, cancellationToken) ? NoContent() : NotFound();
        }

        [HttpPut("{id:guid}/artworks/{artworkId:guid}")]
        public async Task<IActionResult> SetArtworkAsync(
            Guid id, Guid artworkId, MembershipInput request, CancellationToken cancellationToken)
        {
            return await collections.SetArtworkAsync(OwnerId, id, artworkId, request.Included!.Value, cancellationToken)
                ? NoContent()
                : NotFound();
        }

        [HttpGet("{id:guid}/archive")]
        public async Task<IActionResult> DownloadArchiveAsync(Guid id, CancellationToken cancellationToken)
        {
            Response.Headers.CacheControl = "private, no-store";
            Response.Headers.XContentTypeOptions = "nosniff";
            try
            {
                Stream? stream = await archives.ExportAsync(OwnerId, id, cancellationToken);
                return stream is null ? NotFound() : File(stream, "application/zip", $"recuerdos-{id:N}.zip");
            }
            catch (CollectionArchiveUnavailableException exception) { return Problem(statusCode: 409, title: exception.Message); }
        }
        public sealed record CollectionInput([Required, StringLength(ArtworkCollection.NameMaxLength)] string Name,
            [MaxLength(1000)] Guid[]? ArtworkIds = null,
            [StringLength(ArtworkCollection.DedicationMaxLength)] string? Dedication = null, Guid? CoverArtworkId = null);

        public sealed record PresentationInput([StringLength(ArtworkCollection.DedicationMaxLength)] string? Dedication, Guid? CoverArtworkId);

        public sealed record MembershipInput([Required] bool? Included);
    }
}
