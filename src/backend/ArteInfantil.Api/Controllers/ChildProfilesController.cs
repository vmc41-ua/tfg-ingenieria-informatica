using ArteInfantil.Application;
using ArteInfantil.Domain;
using ArteInfantil.Infrastructure;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;

namespace ArteInfantil.Api.Controllers
{
    [ApiController]
    [Authorize]
    [Route("api/child-profiles")]
    public sealed class ChildProfilesController(
        IChildProfileRepository profiles,
        FamilyDbContext database,
        TimeProvider clock) : ControllerBase
    {
        private Guid OwnerId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        [HttpGet]
        public async Task<ActionResult<IReadOnlyList<ProfileDetails>>> ListAsync(CancellationToken cancellationToken)
        {
            IReadOnlyList<ChildProfile> results = await profiles.ListAsync(OwnerId, cancellationToken);
            return results.Select(profile => ProfileDetails.From(profile, OwnerId)).ToArray();
        }

        [HttpGet("{id:guid}")]
        public async Task<ActionResult<ProfileDetails>> GetAsync(Guid id, CancellationToken cancellationToken)
        {
            ChildProfile? profile = await profiles.FindAccessibleAsync(OwnerId, id, cancellationToken);
            return profile is null ? NotFound() : ProfileDetails.From(profile, OwnerId);
        }

        [HttpPost]
        [Consumes("application/json")]
        public async Task<ActionResult<ProfileDetails>> CreateAsync(ProfileInput request, CancellationToken cancellationToken)
        {
            if (!IsValidBirthDate(request.BirthDate))
            {
                return ValidationProblem(ModelState);
            }

            return await SaveNewProfileAsync(new ChildProfile(OwnerId, request.Name.Trim(), request.BirthDate!.Value), cancellationToken);
        }

        [HttpPost]
        [Consumes("multipart/form-data")]
        [RequestSizeLimit(2 * 1024 * 1024 + 65536)]
        public async Task<ActionResult<ProfileDetails>> CreateWithAppearanceAsync([FromForm] ProfileCreationForm request, CancellationToken cancellationToken)
        {
            if (!IsValidBirthDate(request.BirthDate))
            {
                return ValidationProblem(ModelState);
            }

            ChildProfile profile = new(OwnerId, request.Name.Trim(), request.BirthDate!.Value);
            try
            {
                profile.SetAppearance(request.Avatar, request.Color);
            }
            catch (ArgumentException)
            {
                ModelState.AddModelError(nameof(request.Avatar), "Elige un avatar y un color de la lista.");
                return ValidationProblem(ModelState);
            }

            if (request.Photo is not null)
            {
                (byte[] Content, string MediaType)? portrait = await PhotoPreviewRenderer.NormalizePortraitAsync(request.Photo, cancellationToken);
                if (portrait is null)
                {
                    ModelState.AddModelError(nameof(request.Photo), "Elige una fotografía JPEG o PNG de hasta 2 MiB y 16 megapíxeles.");
                    return ValidationProblem(ModelState);
                }

                profile.SetPhoto(Guid.NewGuid());
                database.ChildPortraits.Add(new ChildPortrait
                {
                    ProfileId = profile.Id,
                    Content = portrait.Value.Content,
                    MediaType = portrait.Value.MediaType,
                });
            }

            return await SaveNewProfileAsync(profile, cancellationToken);
        }

        private async Task<ActionResult<ProfileDetails>> SaveNewProfileAsync(ChildProfile profile, CancellationToken cancellationToken)
        {
            profiles.Add(profile);
            await profiles.SaveChangesAsync(cancellationToken);

            return CreatedAtAction(nameof(GetAsync), new { id = profile.Id }, ProfileDetails.From(profile, OwnerId));
        }

        [HttpPut("{id:guid}")]
        public async Task<IActionResult> UpdateAsync(Guid id, ProfileInput request, CancellationToken cancellationToken)
        {
            if (!IsValidBirthDate(request.BirthDate))
            {
                return ValidationProblem(ModelState);
            }

            try
            {
                ProfileChangeResult result = await profiles.UpdateAsync(OwnerId, id, request.Name.Trim(), request.BirthDate!.Value, cancellationToken);
                if (result == ProfileChangeResult.NotFound)
                {
                    return NotFound();
                }

                if (result == ProfileChangeResult.BirthDateAfterArtwork)
                {
                    ModelState.AddModelError(nameof(request.BirthDate), "La fecha de nacimiento no puede ser posterior a una de las obras guardadas. Revisa primero sus fechas.");
                    return ValidationProblem(ModelState);
                }
                return NoContent();
            }
            catch (TimeoutException) { return Problem(statusCode: 409, title: "Otro cambio del perfil sigue en curso. Inténtalo de nuevo."); }
        }

        [HttpDelete("{id:guid}")]
        public async Task<IActionResult> DeleteAsync(Guid id, CancellationToken cancellationToken)
        {
            try
            {
                ProfileChangeResult result = await profiles.DeleteEmptyAsync(OwnerId, id, cancellationToken);
                if (result == ProfileChangeResult.NotFound)
                {
                    return NotFound();
                }

                if (result == ProfileChangeResult.ContainsArtworks)
                {
                    return Problem(statusCode: 409, title: "El perfil tiene obras guardadas. Elimina sus obras antes de borrar el perfil.");
                }

                return NoContent();
            }
            catch (TimeoutException) { return Problem(statusCode: 409, title: "Otro cambio del perfil sigue en curso. Inténtalo de nuevo."); }
        }

        private bool IsValidBirthDate(DateOnly? birthDate)
        {
            if (birthDate.HasValue && birthDate.Value <= DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime))
            {
                return true;
            }

            ModelState.AddModelError(nameof(ProfileInput.BirthDate), "La fecha de nacimiento debe ser válida y no puede ser futura.");
            return false;
        }

        public sealed record ProfileInput(
            [Required, StringLength(100)] string Name,
            [Required] DateOnly? BirthDate);

        public sealed record ProfileCreationForm(
            [Required, StringLength(100)] string Name,
            [Required] DateOnly? BirthDate,
            [Required, StringLength(20)] string Avatar,
            [Required, StringLength(20)] string Color,
            IFormFile? Photo);

        public sealed record ProfileDetails(Guid Id, string Name, DateOnly BirthDate, bool CanManage, string Avatar, string Color, string? PhotoUrl)
        {
            public static ProfileDetails From(ChildProfile profile, Guid accountId)
            {
                return new(profile.Id, profile.Name, profile.BirthDate, profile.OwnerId == accountId, profile.Avatar, profile.Color, profile.PhotoVersion.HasValue ? $"/api/child-profiles/{profile.Id}/photo?v={profile.PhotoVersion}" : null);
            }
        }
    }
}
