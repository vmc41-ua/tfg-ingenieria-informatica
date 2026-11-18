using ArteInfantil.Application;
using ArteInfantil.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace ArteInfantil.Api.Controllers
{
    [ApiController]
    [Authorize]
    [Route("api/artworks")]
    public sealed class CreativeProcessesController(IArtworkRepository artworks, IArtworkLinkRepository links) : ControllerBase
    {
        private Guid AccountId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        [HttpGet("{id:guid}/creative-process")]
        public async Task<ActionResult<IReadOnlyList<ArtworkLinkDetails>>> ListAsync(Guid id, CancellationToken cancellationToken)
        {
            if (await artworks.FindAsync(AccountId, id, cancellationToken) is null)
            {
                return NotFound();
            }

            IReadOnlyList<ArtworkLink> entries = await links.ListAsync(id, cancellationToken);
            return entries.Select(link => new ArtworkLinkDetails(link.SketchId, link.FinishedId)).ToArray();
        }

        [HttpPut("{id:guid}/sketches/{sketchId:guid}")]
        public async Task<IActionResult> LinkAsync(Guid id, Guid sketchId, CancellationToken cancellationToken)
        {
            try
            {
                ArtworkLinkResult result = await links.LinkAsync(AccountId, sketchId, id, cancellationToken);
                if (result == ArtworkLinkResult.NotFound)
                {
                    return NotFound();
                }

                if (result == ArtworkLinkResult.InvalidCycle)
                {
                    ModelState.AddModelError("Obra", "No se puede vincular un dibujo consigo mismo ni crear una cadena que vuelva al principio.");
                    return ValidationProblem(ModelState);
                }
                return NoContent();
            }
            catch (TimeoutException) { return Problem(statusCode: 409, title: "Otro cambio del perfil sigue en curso. Inténtalo de nuevo."); }
        }

        [HttpDelete("{id:guid}/sketches/{sketchId:guid}")]
        public async Task<IActionResult> UnlinkAsync(Guid id, Guid sketchId, CancellationToken cancellationToken)
        {
            try { return await links.UnlinkAsync(AccountId, sketchId, id, cancellationToken) ? NoContent() : NotFound(); }
            catch (TimeoutException) { return Problem(statusCode: 409, title: "Otro cambio del perfil sigue en curso. Inténtalo de nuevo."); }
        }

        public sealed record ArtworkLinkDetails(Guid SketchId, Guid FinishedId);
    }
}
