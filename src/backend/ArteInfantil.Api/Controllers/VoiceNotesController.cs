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
    [Route("api/artworks/{id:guid}/voice-note")]
    public sealed class VoiceNotesController(IArtworkRepository artworks, IChildProfileRepository profiles,
        IArtworkVoiceNoteRepository notes, IAudioConverter converter) : ControllerBase
    {
        private Guid AccountId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        [HttpGet]
        public async Task<IActionResult> GetAsync(Guid id, CancellationToken cancellationToken)
        {
            if (await artworks.FindAsync(AccountId, id, cancellationToken) is null)
            {
                return NotFound();
            }

            ArtworkVoiceNote? note = await notes.FindAsync(id, cancellationToken);
            if (note is null)
            {
                return NotFound();
            }

            Response.Headers.CacheControl = "private, no-store";
            Response.Headers.XContentTypeOptions = "nosniff";
            return File(note.Content, "audio/wav", enableRangeProcessing: true);
        }

        [HttpPut]
        [RequestSizeLimit(ArtworkVoiceNote.MaxBytes + 65536)]
        [RequestFormLimits(MultipartBodyLengthLimit = ArtworkVoiceNote.MaxBytes + 65536)]
        public async Task<IActionResult> SaveAsync(Guid id, [FromForm] VoiceNoteInput request, CancellationToken cancellationToken)
        {
            Guid accountId = AccountId;
            ArtworkEntry? entry = await artworks.FindAsync(accountId, id, cancellationToken);
            if (entry is null || await profiles.FindAsync(accountId, entry.Artwork.ChildProfileId, cancellationToken) is null)
            {
                return NotFound();
            }

            if (request.Audio.Length is <= 0 or > ArtworkVoiceNote.MaxBytes)
            {
                ModelState.AddModelError("Audio", "Adjunta un audio de hasta 10 MiB y dos minutos.");
                return ValidationProblem(ModelState);
            }

            await using Stream stream = request.Audio.OpenReadStream();
            NormalizedAudio? audio;
            try { audio = await converter.ConvertAsync(stream, cancellationToken); }
            catch (InvalidOperationException) { return Problem(statusCode: 503, title: "El procesador de audio no está disponible. Inténtalo más tarde."); }
            if (audio is null)
            {
                ModelState.AddModelError("Audio", "No se pudo leer el audio o supera los dos minutos. Puedes usar MP3, M4A, OGG, WebM o WAV.");
                return ValidationProblem(ModelState);
            }

            return await notes.SaveAsync(accountId, new ArtworkVoiceNote(id, audio.Content, audio.DurationSeconds), cancellationToken)
                ? NoContent() : NotFound();
        }

        [HttpDelete]
        public async Task<IActionResult> DeleteAsync(Guid id, CancellationToken cancellationToken)
        {
            return await notes.DeleteAsync(AccountId, id, cancellationToken) ? NoContent() : NotFound();
        }

        public sealed class VoiceNoteInput
        {
            [Required]
            public IFormFile Audio { get; set; } = null!;
        }
    }
}
