using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using ArteInfantil.Application;
using ArteInfantil.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ArteInfantil.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/child-profiles")]
public sealed class ChildProfilesController(
    IChildProfileRepository profiles,
    TimeProvider clock) : ControllerBase
{
    private Guid OwnerId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<ProfileDetails>>> List(CancellationToken cancellationToken)
    {
        var results = await profiles.ListAsync(OwnerId, cancellationToken);
        return results.Select(profile => ProfileDetails.From(profile, OwnerId)).ToArray();
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ProfileDetails>> Get(Guid id, CancellationToken cancellationToken)
    {
        var profile = await profiles.FindAccessibleAsync(OwnerId, id, cancellationToken);
        return profile is null ? NotFound() : ProfileDetails.From(profile, OwnerId);
    }

    [HttpPost]
    public async Task<ActionResult<ProfileDetails>> Create(ProfileInput request, CancellationToken cancellationToken)
    {
        if (!IsValidBirthDate(request.BirthDate))
        {
            return ValidationProblem(ModelState);
        }

        var profile = new ChildProfile(OwnerId, request.Name.Trim(), request.BirthDate!.Value);
        profiles.Add(profile);
        await profiles.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(Get), new { id = profile.Id }, ProfileDetails.From(profile, OwnerId));
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, ProfileInput request, CancellationToken cancellationToken)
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
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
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

    public sealed record ProfileDetails(Guid Id, string Name, DateOnly BirthDate, bool CanManage)
    {
        public static ProfileDetails From(ChildProfile profile, Guid accountId) =>
            new(profile.Id, profile.Name, profile.BirthDate, profile.OwnerId == accountId);
    }
}
