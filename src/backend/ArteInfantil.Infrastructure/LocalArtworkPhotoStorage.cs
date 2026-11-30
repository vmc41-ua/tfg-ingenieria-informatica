using ArteInfantil.Application;

namespace ArteInfantil.Infrastructure
{
    public sealed class LocalArtworkPhotoStorage : IArtworkPhotoStorage
    {
        private readonly string _directory;

        public LocalArtworkPhotoStorage(string directory)
        {
            if (!Path.IsPathFullyQualified(directory))
            {
                throw new ArgumentException("La ruta de almacenamiento debe ser absoluta.", nameof(directory));
            }

            _directory = Path.GetFullPath(directory);
        }

        public async Task<string> SaveAsync(Stream source, string mediaType, CancellationToken cancellationToken)
        {
            string extension = mediaType switch
            {
                "image/jpeg" => ".jpg",
                "image/png" => ".png",
                _ => throw new ArgumentException("La fotografía debe ser JPEG o PNG.", nameof(mediaType))
            };

            Directory.CreateDirectory(_directory);
            string key = Guid.NewGuid().ToString("N") + extension;
            string destination = PathFor(key);
            string temporaryPath = destination + ".part";

            try
            {
                await using (FileStream file = new(
                    temporaryPath, FileMode.CreateNew, FileAccess.Write, FileShare.None, 65536, useAsync: true))
                {
                    byte[] buffer = new byte[65536];
                    long totalBytes = 0;
                    int bytesRead;

                    while ((bytesRead = await source.ReadAsync(buffer.AsMemory(), cancellationToken)) > 0)
                    {
                        totalBytes += bytesRead;
                        if (totalBytes > IArtworkPhotoStorage.MaxPhotoBytes)
                        {
                            throw new InvalidDataException("La fotografía supera los 10 MB.");
                        }

                        await file.WriteAsync(buffer.AsMemory(0, bytesRead), cancellationToken);
                    }

                    if (totalBytes == 0)
                    {
                        throw new InvalidDataException("La fotografía está vacía.");
                    }
                }

                cancellationToken.ThrowIfCancellationRequested();
                File.Move(temporaryPath, destination);
                return key;
            }
            finally
            {
                File.Delete(temporaryPath);
            }
        }

        public Stream? OpenRead(string storageKey)
        {
            try
            {
                return new FileStream(
                    PathFor(storageKey), FileMode.Open, FileAccess.Read, FileShare.Read | FileShare.Delete, 65536, useAsync: true);
            }
            catch (FileNotFoundException)
            {
                return null;
            }
            catch (DirectoryNotFoundException)
            {
                return null;
            }
        }

        public void Delete(string storageKey)
        {
            string path = PathFor(storageKey);
            if (Directory.Exists(_directory))
            {
                File.Delete(path);
            }
        }

        private string PathFor(string storageKey)
        {
            if (storageKey.Length != 36 ||
                storageKey[32..] is not (".jpg" or ".png") ||
                !Guid.TryParseExact(storageKey[..32], "N", out Guid id) ||
                !string.Equals(storageKey[..32], id.ToString("N"), StringComparison.Ordinal))
            {
                throw new ArgumentException("La clave de almacenamiento no es válida.", nameof(storageKey));
            }

            return Path.Combine(_directory, storageKey);
        }
    }
}
