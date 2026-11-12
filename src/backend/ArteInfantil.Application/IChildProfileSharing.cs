namespace ArteInfantil.Application
{
    public interface IChildProfileSharing
    {
        Task<ProfileInvitation?> InviteAsync(Guid ownerId, Guid profileId, CancellationToken cancellationToken);
        Task<bool> AcceptAsync(Guid accountId, string code, CancellationToken cancellationToken);
        Task<IReadOnlyList<ProfileGuest>> ListGuestsAsync(Guid ownerId, Guid profileId, CancellationToken cancellationToken);
        Task<bool> RevokeAsync(Guid ownerId, Guid profileId, Guid accountId, CancellationToken cancellationToken);
    }

    public sealed record ProfileInvitation(string Code, DateTimeOffset ExpiresAt);
    public sealed record ProfileGuest(Guid AccountId, string Email, string? DisplayName);
}
