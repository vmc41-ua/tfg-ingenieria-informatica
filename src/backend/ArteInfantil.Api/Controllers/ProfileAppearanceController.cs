using ArteInfantil.Application;
using ArteInfantil.Domain;
using ArteInfantil.Infrastructure;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;

namespace ArteInfantil.Api.Controllers
{
    [ApiController, Authorize]
    public sealed class ProfileAppearanceController(FamilyDbContext db, IChildProfileRepository profiles) : ControllerBase
    {
        private Guid AccountId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        private void PrivateResponse() { Response.Headers.CacheControl = "private, no-store"; Response.Headers.XContentTypeOptions = "nosniff"; }

        [HttpGet("api/account/photo")]
        public async Task<IActionResult> AccountPhotoAsync(CancellationToken ct)
        {
            AccountPortrait? image = await db.AccountPortraits.AsNoTracking().SingleOrDefaultAsync(p => p.AccountId == AccountId, ct);
            PrivateResponse(); return image is null ? NotFound() : File(image.Content, image.MediaType);
        }
        [HttpGet("api/child-profiles/{id:guid}/photo")]
        public async Task<IActionResult> ChildPhotoAsync(Guid id, CancellationToken ct)
        {
            if (await profiles.FindAccessibleAsync(AccountId, id, ct) is null)
            {
                return NotFound();
            }

            ChildPortrait? image = await db.ChildPortraits.AsNoTracking().SingleOrDefaultAsync(p => p.ProfileId == id, ct);
            PrivateResponse(); return image is null ? NotFound() : File(image.Content, image.MediaType);
        }
        [HttpPut("api/child-profiles/{id:guid}/appearance")]
        public async Task<IActionResult> AppearanceAsync(Guid id, AppearanceInput request, CancellationToken ct)
        {
            ChildProfile? child = await profiles.FindAsync(AccountId, id, ct);
            if (child is null)
            {
                return NotFound();
            }

            try { child.SetAppearance(request.Avatar, request.Color); }
            catch (ArgumentException) { return Problem(statusCode: 400, title: "Elige un avatar y un color de la lista."); }
            await db.SaveChangesAsync(ct);
            return Ok(ChildProfilesController.ProfileDetails.From(child, AccountId));
        }
        [HttpPost("api/account/photo"), RequestSizeLimit(2 * 1024 * 1024 + 65536)]
        public async Task<IActionResult> UploadAccountAsync([FromForm] IFormFile photo, CancellationToken ct)
        {
            FamilyAccount account = await db.Users.SingleAsync(a => a.Id == AccountId, ct);
            (byte[] Content, string MediaType)? normalized = await PhotoPreviewRenderer.NormalizePortraitAsync(photo, ct);
            if (normalized is null)
            {
                return InvalidPhoto();
            }

            AccountPortrait? image = await db.AccountPortraits.FindAsync([AccountId], ct);
            if (image is null) { image = new AccountPortrait { AccountId = AccountId }; db.AccountPortraits.Add(image); }
            image.Content = normalized.Value.Content; image.MediaType = normalized.Value.MediaType;
            account.PhotoVersion = Guid.NewGuid(); await db.SaveChangesAsync(ct);
            return Ok(new { photoUrl = $"/api/account/photo?v={account.PhotoVersion}" });
        }
        [HttpPost("api/child-profiles/{id:guid}/photo"), RequestSizeLimit(2 * 1024 * 1024 + 65536)]
        public async Task<IActionResult> UploadChildAsync(Guid id, [FromForm] IFormFile photo, CancellationToken ct)
        {
            ChildProfile? child = await profiles.FindAsync(AccountId, id, ct);
            if (child is null)
            {
                return NotFound();
            }

            (byte[] Content, string MediaType)? normalized = await PhotoPreviewRenderer.NormalizePortraitAsync(photo, ct);
            if (normalized is null)
            {
                return InvalidPhoto();
            }

            ChildPortrait? image = await db.ChildPortraits.FindAsync([id], ct);
            if (image is null) { image = new ChildPortrait { ProfileId = id }; db.ChildPortraits.Add(image); }
            image.Content = normalized.Value.Content; image.MediaType = normalized.Value.MediaType;
            child.SetPhoto(Guid.NewGuid()); await db.SaveChangesAsync(ct);
            return Ok(new { photoUrl = $"/api/child-profiles/{id}/photo?v={child.PhotoVersion}" });
        }
        [HttpDelete("api/account/photo")]
        public async Task<IActionResult> DeleteAccountAsync(CancellationToken ct)
        {
            FamilyAccount account = await db.Users.SingleAsync(a => a.Id == AccountId, ct);
            AccountPortrait? image = await db.AccountPortraits.FindAsync([AccountId], ct);
            if (image is not null)
            {
                db.AccountPortraits.Remove(image);
            }

            account.PhotoVersion = null; await db.SaveChangesAsync(ct); return NoContent();
        }
        [HttpDelete("api/child-profiles/{id:guid}/photo")]
        public async Task<IActionResult> DeleteChildAsync(Guid id, CancellationToken ct)
        {
            ChildProfile? child = await profiles.FindAsync(AccountId, id, ct);
            if (child is null)
            {
                return NotFound();
            }

            ChildPortrait? image = await db.ChildPortraits.FindAsync([id], ct);
            if (image is not null)
            {
                db.ChildPortraits.Remove(image);
            }

            child.SetPhoto(null); await db.SaveChangesAsync(ct); return NoContent();
        }
        private IActionResult InvalidPhoto()
        {
            return Problem(statusCode: 400, title: "Elige una fotografía JPEG o PNG de hasta 2 MiB y 16 megapíxeles.");
        }

        public sealed record AppearanceInput([Required, StringLength(20)] string Avatar, [Required, StringLength(20)] string Color);
    }
}
