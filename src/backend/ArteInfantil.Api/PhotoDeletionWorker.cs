using ArteInfantil.Application;
using ArteInfantil.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace ArteInfantil.Api
{
    public sealed class PhotoDeletionWorker(IServiceScopeFactory scopes, ILogger<PhotoDeletionWorker> logger) : BackgroundService
    {
        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            using PeriodicTimer timer = new(TimeSpan.FromSeconds(15));
            do
            {
                try
                {
                    await using AsyncServiceScope scope = scopes.CreateAsyncScope();
                    FamilyDbContext db = scope.ServiceProvider.GetRequiredService<FamilyDbContext>();
                    IArtworkPhotoStorage storage = scope.ServiceProvider.GetRequiredService<IArtworkPhotoStorage>();
                    List<string> keys = await db.PendingPhotoDeletions.AsNoTracking()
                        .OrderBy(item => item.StorageKey).Take(100)
                        .Select(item => item.StorageKey).ToListAsync(stoppingToken);
                    foreach (string key in keys)
                    {
                        try
                        {
                            storage.Delete(key);
                            await db.PendingPhotoDeletions.Where(item => item.StorageKey == key)
                                .ExecuteDeleteAsync(stoppingToken);
                        }
                        catch (Exception exception) when (exception is IOException or UnauthorizedAccessException)
                        {
                            logger.LogWarning(exception, "Se reintentará la eliminación de una fotografía.");
                        }
                    }
                }
                catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                {
                    return;
                }
                catch (Exception exception)
                {
                    logger.LogError(exception, "No se pudo completar la limpieza de fotografías pendientes.");
                }
            }
            while (await timer.WaitForNextTickAsync(stoppingToken));
        }
    }
}
