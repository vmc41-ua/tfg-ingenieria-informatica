using ArteInfantil.Application;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;

namespace ArteInfantil.Api.Controllers
{
    [ApiController]
    [Authorize]
    [Route("api/child-profiles")]
    public sealed class ProfileSharingController(IChildProfileSharing sharing, IChildProfileRepository profiles) : ControllerBase
    {
        private Guid AccountId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        [HttpPost("{profileId:guid}/invitations")]
        public async Task<ActionResult<ProfileInvitation>> InviteAsync(Guid profileId, CancellationToken cancellationToken)
        {
            ProfileInvitation? invitation = await sharing.InviteAsync(AccountId, profileId, cancellationToken);
            return invitation is null ? NotFound() : StatusCode(StatusCodes.Status201Created, invitation);
        }

        [HttpPost("invitations/accept")]
        public async Task<IActionResult> AcceptAsync(InvitationInput request, CancellationToken cancellationToken)
        {
            return await sharing.AcceptAsync(AccountId, request.Code, cancellationToken) ? NoContent() : NotFound();
        }

        [HttpGet("{profileId:guid}/guests")]
        public async Task<ActionResult<IReadOnlyList<ProfileGuest>>> GuestsAsync(Guid profileId, CancellationToken cancellationToken)
        {
            Guid accountId = AccountId;
            if (await profiles.FindAsync(accountId, profileId, cancellationToken) is null)
            {
                return NotFound();
            }

            IReadOnlyList<ProfileGuest> guests = await sharing.ListGuestsAsync(accountId, profileId, cancellationToken);
            return guests.ToArray();
        }

        [HttpDelete("{profileId:guid}/guests/{guestId:guid}")]
        public async Task<IActionResult> RevokeAsync(Guid profileId, Guid guestId, CancellationToken cancellationToken)
        {
            return await sharing.RevokeAsync(AccountId, profileId, guestId, cancellationToken) ? NoContent() : NotFound();
        }

        public sealed record InvitationInput([Required, StringLength(64, MinimumLength = 64)] string Code);
    }
}
