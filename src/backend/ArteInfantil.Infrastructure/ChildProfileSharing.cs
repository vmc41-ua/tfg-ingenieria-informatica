using ArteInfantil.Application;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using System.Security.Cryptography;

namespace ArteInfantil.Infrastructure
{
    internal sealed class ChildProfileAccess
    {
        public Guid ProfileId { get; set; }
        public Guid AccountId { get; set; }
    }

    internal sealed class ChildProfileInvitation
    {
        public string CodeHash { get; set; } = string.Empty;
        public Guid ProfileId { get; set; }
        public DateTimeOffset ExpiresAt { get; set; }
        public DateTimeOffset? AcceptedAt { get; set; }
    }

    public sealed class ChildProfileSharing(FamilyDbContext db, TimeProvider clock) : IChildProfileSharing
    {
        public async Task<ProfileInvitation?> InviteAsync(Guid ownerId, Guid profileId, CancellationToken cancellationToken)
        {
            if (!await db.ChildProfiles.AnyAsync(profile => profile.Id == profileId && profile.OwnerId == ownerId, cancellationToken))
            {
                return null;
            }

            byte[] secret = RandomNumberGenerator.GetBytes(32);
            DateTimeOffset expiresAt = clock.GetUtcNow().AddDays(7);
            db.ChildProfileInvitations.Add(new ChildProfileInvitation
            {
                CodeHash = Hash(secret),
                ProfileId = profileId,
                ExpiresAt = expiresAt,
            });
            await db.SaveChangesAsync(cancellationToken);
            return new ProfileInvitation(Convert.ToHexString(secret), expiresAt);
        }

        public async Task<bool> AcceptAsync(Guid accountId, string code, CancellationToken cancellationToken)
        {
            if (code.Length != 64 || !code.All(Uri.IsHexDigit))
            {
                return false;
            }

            string hash = Hash(Convert.FromHexString(code));
            DateTimeOffset now = clock.GetUtcNow();
            IQueryable<ChildProfileInvitation> available = db.ChildProfileInvitations.Where(invitation =>
                invitation.CodeHash == hash && invitation.AcceptedAt == null && invitation.ExpiresAt > now &&
                db.ChildProfiles.Any(profile => profile.Id == invitation.ProfileId && profile.OwnerId != accountId));
            await using IDbContextTransaction transaction = await db.Database.BeginTransactionAsync(cancellationToken);
            ChildProfileInvitation? invite = await available.AsNoTracking().SingleOrDefaultAsync(cancellationToken);
            if (invite is null)
            {
                return false;
            }

            int claimed = await available.ExecuteUpdateAsync(
                update => update.SetProperty(invitation => invitation.AcceptedAt, now), cancellationToken);
            if (claimed == 0)
            {
                return false;
            }

            ChildProfileAccess access = new() { ProfileId = invite.ProfileId, AccountId = accountId };
            if (!await db.ChildProfileAccesses.AnyAsync(item => item.ProfileId == invite.ProfileId && item.AccountId == accountId, cancellationToken))
            {
                db.ChildProfileAccesses.Add(access);
                try
                {
                    await db.SaveChangesAsync(cancellationToken);
                }
                catch (DbUpdateException exception) when (exception.InnerException is SqlException { Number: 2601 or 2627 })
                {
                    db.Entry(access).State = EntityState.Detached;
                }
            }

            await transaction.CommitAsync(cancellationToken);
            return true;
        }

        public async Task<IReadOnlyList<ProfileGuest>> ListGuestsAsync(Guid ownerId, Guid profileId, CancellationToken cancellationToken)
        {
            return await (
                from access in Guests(ownerId, profileId)
                join account in db.Users on access.AccountId equals account.Id
                orderby account.Email
                select new ProfileGuest(account.Id, account.Email ?? string.Empty, account.DisplayName))
                .ToListAsync(cancellationToken);
        }

        public async Task<bool> RevokeAsync(Guid ownerId, Guid profileId, Guid accountId, CancellationToken cancellationToken)
        {
            return await Guests(ownerId, profileId).Where(access => access.AccountId == accountId)
                .ExecuteDeleteAsync(cancellationToken) > 0;
        }

        private IQueryable<ChildProfileAccess> Guests(Guid ownerId, Guid profileId)
        {
            return db.ChildProfileAccesses.Where(access => access.ProfileId == profileId &&
                db.ChildProfiles.Any(profile => profile.Id == access.ProfileId && profile.OwnerId == ownerId));
        }

        private static string Hash(byte[] code)
        {
            return Convert.ToHexString(SHA256.HashData(code));
        }
    }
}
