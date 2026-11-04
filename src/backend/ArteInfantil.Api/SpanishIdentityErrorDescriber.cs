using Microsoft.AspNetCore.Identity;

namespace ArteInfantil.Api
{
    public sealed class SpanishIdentityErrorDescriber : IdentityErrorDescriber
    {
        public override IdentityError DefaultError()
        {
            return Error(nameof(DefaultError), "No se pudo completar el cambio de la cuenta. Inténtalo de nuevo.");
        }

        public override IdentityError ConcurrencyFailure()
        {
            return Error(nameof(ConcurrencyFailure), "La cuenta ha cambiado mientras la editabas. Actualiza la página e inténtalo de nuevo.");
        }

        public override IdentityError PasswordMismatch()
        {
            return Error(nameof(PasswordMismatch), "La contraseña actual no es correcta.");
        }

        public override IdentityError InvalidUserName(string? userName)
        {
            return Error(nameof(InvalidUserName), "Revisa el correo electrónico de la cuenta.");
        }

        public override IdentityError InvalidEmail(string? email)
        {
            return Error(nameof(InvalidEmail), "Introduce un correo electrónico válido.");
        }

        public override IdentityError DuplicateUserName(string userName)
        {
            return Error(nameof(DuplicateUserName), "Ya existe una cuenta con ese correo electrónico.");
        }

        public override IdentityError DuplicateEmail(string email)
        {
            return Error(nameof(DuplicateEmail), "Ya existe una cuenta con ese correo electrónico.");
        }

        public override IdentityError PasswordTooShort(int length)
        {
            return Error(nameof(PasswordTooShort), $"La contraseña debe tener al menos {length} caracteres.");
        }

        public override IdentityError PasswordRequiresDigit()
        {
            return Error(nameof(PasswordRequiresDigit), "La contraseña debe incluir un número.");
        }

        public override IdentityError PasswordRequiresLower()
        {
            return Error(nameof(PasswordRequiresLower), "La contraseña debe incluir una letra minúscula.");
        }

        public override IdentityError PasswordRequiresUpper()
        {
            return Error(nameof(PasswordRequiresUpper), "La contraseña debe incluir una letra mayúscula.");
        }

        public override IdentityError PasswordRequiresNonAlphanumeric()
        {
            return Error(nameof(PasswordRequiresNonAlphanumeric), "La contraseña debe incluir un símbolo.");
        }

        public override IdentityError PasswordRequiresUniqueChars(int uniqueChars)
        {
            return Error(nameof(PasswordRequiresUniqueChars), $"La contraseña debe incluir al menos {uniqueChars} caracteres distintos.");
        }

        private static IdentityError Error(string code, string description)
        {
            return new() { Code = code, Description = description };
        }
    }
}
