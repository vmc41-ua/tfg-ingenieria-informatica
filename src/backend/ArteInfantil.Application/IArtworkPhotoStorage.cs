namespace ArteInfantil.Application
{
    public interface IArtworkPhotoStorage
    {
        const long MaxPhotoBytes = 10 * 1024 * 1024;

        Task<string> SaveAsync(Stream source, string mediaType, CancellationToken cancellationToken);
        Stream? OpenRead(string storageKey);
        void Delete(string storageKey);
    }
}
