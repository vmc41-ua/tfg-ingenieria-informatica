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
        return results.Select(ProfileDetails.From).ToArray();
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ProfileDetails>> Get(Guid id, CancellationToken cancellationToken)
    {
        var profile = await profiles.FindAsync(OwnerId, id, cancellationToken);
        return profile is null ? NotFound() : ProfileDetails.From(profile);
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

        return CreatedAtAction(nameof(Get), new { id = profile.Id }, ProfileDetails.From(profile));
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, ProfileInput request, CancellationToken cancellationToken)
    {
        var profile = await profiles.FindAsync(OwnerId, id, cancellationToken);
        if (profile is null)
        {
            return NotFound();
        }

        if (!IsValidBirthDate(request.BirthDate))
        {
            return ValidationProblem(ModelState);
        }

        profile.Update(request.Name.Trim(), request.BirthDate!.Value);
        await profiles.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var profile = await profiles.FindAsync(OwnerId, id, cancellationToken);
        if (profile is null)
        {
            return NotFound();
        }

        profiles.Remove(profile);
        await profiles.SaveChangesAsync(cancellationToken);
        return NoContent();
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

    public sealed record ProfileDetails(Guid Id, string Name, DateOnly BirthDate)
    {
        public static ProfileDetails From(ChildProfile profile) =>
            new(profile.Id, profile.Name, profile.BirthDate);
    }
}
