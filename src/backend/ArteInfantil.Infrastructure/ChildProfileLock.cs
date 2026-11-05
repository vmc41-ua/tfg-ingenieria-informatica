using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using System.Data;
using System.Data.Common;

namespace ArteInfantil.Infrastructure
{
    internal static class ChildProfileLock
    {
        public static async Task AcquireAsync(FamilyDbContext db, Guid profileId, CancellationToken cancellationToken)
        {
            await using DbCommand command = db.Database.GetDbConnection().CreateCommand();
            command.Transaction = db.Database.CurrentTransaction?.GetDbTransaction()
                ?? throw new InvalidOperationException("La modificación del perfil requiere una transacción.");
            command.CommandText = "DECLARE @result int; EXEC @result = sys.sp_getapplock @Resource=@resource, @LockMode='Exclusive', @LockOwner='Transaction', @LockTimeout=5000; SELECT @result;";
            command.Parameters.Add(new SqlParameter("@resource", SqlDbType.NVarChar, 255) { Value = "child-profile:" + profileId.ToString("N") });
            int result = (int)(await command.ExecuteScalarAsync(cancellationToken) ?? -999);
            if (result < 0)
            {
                throw new TimeoutException("Otro cambio del perfil sigue en curso.");
            }
        }
    }
}
