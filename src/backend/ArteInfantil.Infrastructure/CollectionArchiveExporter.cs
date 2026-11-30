using ArteInfantil.Application;
using ArteInfantil.Domain;
using System.IO.Compression;
using System.Text;
using System.Text.Json;

namespace ArteInfantil.Infrastructure
{
    public sealed class CollectionArchiveExporter(IArtworkCollectionRepository collections, IArtworkRepository artworks,
        IChildProfileRepository profiles, IArtworkVoiceNoteRepository notes, IArtworkLinkRepository links,
        IArtworkPhotoStorage storage, TimeProvider clock) : ICollectionArchiveExporter
    {
        private static readonly SemaphoreSlim _slots = new(2);
        private static readonly JsonSerializerOptions _jsonOptions = new(JsonSerializerDefaults.Web) { WriteIndented = true };

        public async Task<Stream?> ExportAsync(Guid accountId, Guid collectionId, CancellationToken cancellationToken)
        {
            await _slots.WaitAsync(cancellationToken);
            try { return await CreateAsync(accountId, collectionId, cancellationToken); }
            finally { _slots.Release(); }
        }

        private async Task<Stream?> CreateAsync(Guid accountId, Guid collectionId, CancellationToken cancellationToken)
        {
            ArtworkCollectionSummary? collection = (await collections.ListAsync(accountId, cancellationToken)).SingleOrDefault(item => item.Id == collectionId);
            if (collection is null)
            {
                return null;
            }

            Dictionary<Guid, ChildProfile> availableProfiles = (await profiles.ListAsync(accountId, cancellationToken)).ToDictionary(profile => profile.Id);
            HashSet<Guid> ids = collection.ArtworkIds.ToHashSet();
            Dictionary<Guid, object> children = new();
            List<object> details = new();
            HashSet<(Guid Sketch, Guid Finished)> stages = new();
            string path = Path.Combine(Path.GetTempPath(), $"recuerdos-collection-{Guid.NewGuid():N}.zip");
            FileStream output = new(path, FileMode.CreateNew, FileAccess.ReadWrite, FileShare.None, 65536,
                FileOptions.Asynchronous | FileOptions.DeleteOnClose);
            try
            {
                using (ZipArchive archive = new(output, ZipArchiveMode.Create, leaveOpen: true, Encoding.UTF8))
                {
                    foreach (Guid id in collection.ArtworkIds)
                    {
                        ArtworkEntry? entry = await artworks.FindAsync(accountId, id, cancellationToken);
                        if (entry is null || !availableProfiles.TryGetValue(entry.Artwork.ChildProfileId, out ChildProfile? child))
                        {
                            throw new CollectionArchiveUnavailableException();
                        }

                        Artwork work = entry.Artwork;
                        ArtworkPhoto photo = entry.Photo;
                        children.TryAdd(child.Id, new { child.Id, child.Name, child.BirthDate });
                        string originalPath = $"obras/{id:N}/original.{(photo.MediaType == "image/png" ? "png" : "jpg")}";
                        await using (Stream? original = storage.OpenRead(photo.StorageKey))
                        {
                            if (original is null)
                            {
                                throw new CollectionArchiveUnavailableException();
                            }

                            await using Stream target = archive.CreateEntry(originalPath, CompressionLevel.NoCompression).Open();
                            await original.CopyToAsync(target, cancellationToken);
                        }
                        ArtworkVoiceNote? voice = await notes.FindAsync(id, cancellationToken);
                        string? voicePath = voice is null ? null : $"obras/{id:N}/voz.wav";
                        if (voice is not null)
                        {
                            await using Stream target = archive.CreateEntry(voicePath!, CompressionLevel.Fastest).Open();
                            await target.WriteAsync(voice.Content, cancellationToken);
                        }
                        IReadOnlyList<ImageAnnotation> annotations = await artworks.ListAnnotationsAsync(photo.Id, cancellationToken);
                        foreach (ArtworkLink link in await links.ListAsync(id, cancellationToken))
                        {
                            if (ids.Contains(link.SketchId) && ids.Contains(link.FinishedId))
                            {
                                stages.Add((link.SketchId, link.FinishedId));
                            }
                        }

                        details.Add(new
                        {
                            work.Id,
                            work.ChildProfileId,
                            work.Title,
                            work.Description,
                            work.CreationDate,
                            work.CreationPlace,
                            originalStatus = work.OriginalStatus.ToString(),
                            work.OriginalLocation,
                            entry.IsFavorite,
                            photo = new
                            {
                                path = originalPath,
                                photo.MediaType,
                                photo.PixelWidth,
                                photo.PixelHeight,
                                adjustment = new { x = photo.CropX, y = photo.CropY, width = photo.CropWidth, height = photo.CropHeight, photo.QuarterTurns, photo.Brightness, photo.Contrast, photo.Warmth, photo.Filter }
                            },
                            annotations = annotations.Select(item => new { item.Id, item.Label, item.X, item.Y, item.Width, item.Height }),
                            voiceNote = voice is null ? null : new { path = voicePath, voice.DurationSeconds },
                        });
                    }
                    ArtworkCollectionSummary? current = (await collections.ListAsync(accountId, cancellationToken)).SingleOrDefault(item => item.Id == collectionId);
                    if (current is null || !ids.SetEquals(current.ArtworkIds))
                    {
                        throw new CollectionArchiveUnavailableException();
                    }

                    await using (Stream manifest = archive.CreateEntry("coleccion.json", CompressionLevel.Fastest).Open())
                    {
                        await JsonSerializer.SerializeAsync(manifest, new
                        {
                            format = "recuerdos-collection",
                            version = 1,
                            exportedAt = clock.GetUtcNow(),
                            collection = new { collection.Id, collection.Name, collection.Dedication, collection.CoverArtworkId, collection.ArtworkIds },
                            profiles = children.Values,
                            artworks = details,
                            creativeProcess = stages.OrderBy(item => item.Sketch).ThenBy(item => item.Finished)
                                .Select(item => new { sketchId = item.Sketch, finishedId = item.Finished }),
                        }, _jsonOptions, cancellationToken);
                    }

                    await using (Stream readme = archive.CreateEntry("LEEME.txt", CompressionLevel.Fastest).Open())
                    {
                        string text = "Colección de Recuerdos\r\n\r\nLas carpetas obras contienen las fotografías originales y las notas de voz disponibles.\r\ncoleccion.json conserva los perfiles, las fechas, los detalles, los recortes y las zonas etiquetadas.\r\nLas relaciones entre bocetos y obras terminadas incluyen solo las obras de esta colección.\r\nEsta descarga permite conservar los archivos fuera de Recuerdos; no es una copia de la base de datos ni se importa automáticamente.\r\n";
                        await readme.WriteAsync(Encoding.UTF8.GetBytes(text), cancellationToken);
                    }
                }
                output.Position = 0;
                return output;
            }
            catch
            {
                await output.DisposeAsync();
                throw;
            }
        }
    }
}
