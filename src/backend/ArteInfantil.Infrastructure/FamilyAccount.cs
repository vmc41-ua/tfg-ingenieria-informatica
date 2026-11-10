using Microsoft.AspNetCore.Identity;

namespace ArteInfantil.Infrastructure;

public sealed class FamilyAccount : IdentityUser<Guid>
{
    public const int DisplayNameMaxLength = 100;
    public string? DisplayName { get; set; }
}
