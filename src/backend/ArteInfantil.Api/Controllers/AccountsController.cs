using ArteInfantil.Infrastructure;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using System.ComponentModel.DataAnnotations;

namespace ArteInfantil.Api.Controllers
{
    [ApiController]
    [Route("api/account")]
    public sealed class AccountsController(
        UserManager<FamilyAccount> accounts,
        SignInManager<FamilyAccount> signInManager) : ControllerBase
    {
        [HttpPost("register")]
        public async Task<IActionResult> RegisterAsync(Credentials request)
        {
            string email = request.Email.Trim();
            FamilyAccount account = new() { UserName = email, Email = email };
            IdentityResult result = await accounts.CreateAsync(account, request.Password);
            if (!result.Succeeded)
            {
                foreach (IdentityError? error in result.Errors.DistinctBy(error => error.Description))
                {
                    ModelState.AddModelError(nameof(Credentials), error.Description);
                }

                return ValidationProblem(ModelState);
            }

            return StatusCode(StatusCodes.Status201Created);
        }

        [HttpPost("login")]
        public async Task<IActionResult> LoginAsync(Credentials request)
        {
            Microsoft.AspNetCore.Identity.SignInResult result = await signInManager.PasswordSignInAsync(
                request.Email.Trim(), request.Password, isPersistent: false, lockoutOnFailure: true);

            return result.Succeeded ? NoContent() : Unauthorized();
        }

        [Authorize]
        [HttpGet("session")]
        public async Task<ActionResult<SessionDetails>> SessionAsync()
        {
            FamilyAccount? account = await accounts.GetUserAsync(User);
            if (account?.Email is null)
            {
                return Unauthorized();
            }

            return new SessionDetails(account.Email, account.DisplayName, account.PhotoVersion.HasValue ? $"/api/account/photo?v={account.PhotoVersion}" : null);
        }

        [Authorize]
        [HttpPost("logout")]
        public async Task<IActionResult> LogoutAsync()
        {
            await signInManager.SignOutAsync();
            return NoContent();
        }

        public sealed record Credentials(
            [Required(ErrorMessage = "Introduce tu correo electrónico."), EmailAddress(ErrorMessage = "Introduce un correo electrónico válido."),
             StringLength(256, ErrorMessage = "El correo electrónico no puede superar los 256 caracteres.")] string Email,
            [Required(ErrorMessage = "Introduce tu contraseña."), StringLength(128, ErrorMessage = "La contraseña no puede superar los 128 caracteres.")] string Password);

        [Authorize]
        [HttpPut("profile")]
        public async Task<ActionResult<SessionDetails>> UpdateProfileAsync(ProfileInput request)
        {
            FamilyAccount? account = await accounts.GetUserAsync(User);
            if (account?.Email is null)
            {
                return Unauthorized();
            }

            account.DisplayName = string.IsNullOrWhiteSpace(request.DisplayName) ? null : request.DisplayName.Trim();
            IdentityResult result = await accounts.UpdateAsync(account);
            if (!result.Succeeded)
            {
                return IdentityProblem(result);
            }

            return new SessionDetails(account.Email, account.DisplayName, account.PhotoVersion.HasValue ? $"/api/account/photo?v={account.PhotoVersion}" : null);
        }

        [Authorize]
        [HttpPut("password")]
        public async Task<IActionResult> ChangePasswordAsync(PasswordInput request)
        {
            FamilyAccount? account = await accounts.GetUserAsync(User);
            if (account is null)
            {
                return Unauthorized();
            }

            IdentityResult result = await accounts.ChangePasswordAsync(account, request.CurrentPassword, request.NewPassword);
            if (!result.Succeeded)
            {
                return IdentityProblem(result);
            }

            await signInManager.RefreshSignInAsync(account);
            return NoContent();
        }

        private ActionResult IdentityProblem(IdentityResult result)
        {
            foreach (IdentityError? error in result.Errors.DistinctBy(error => error.Description))
            {
                ModelState.AddModelError("Cuenta", error.Description);
            }

            return ValidationProblem(ModelState);
        }

        public sealed record ProfileInput([StringLength(FamilyAccount.DisplayNameMaxLength, ErrorMessage = "El nombre visible no puede superar los 100 caracteres.")] string? DisplayName);

        public sealed record PasswordInput(
            [Required(ErrorMessage = "Introduce la contraseña actual."), StringLength(128, ErrorMessage = "La contraseña actual no puede superar los 128 caracteres.")] string CurrentPassword,
            [Required(ErrorMessage = "Introduce la nueva contraseña."), StringLength(128, ErrorMessage = "La nueva contraseña no puede superar los 128 caracteres.")] string NewPassword);

        public sealed record SessionDetails(string Email, string? DisplayName, string? PhotoUrl);
    }
}
