using ArteInfantil.Application;
using ArteInfantil.Domain;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using System.Buffers.Binary;
using System.ComponentModel;
using System.Diagnostics;

namespace ArteInfantil.Infrastructure
{
    public sealed class FfmpegAudioConverter(IConfiguration configuration, ILogger<FfmpegAudioConverter> logger) : IAudioConverter, IDisposable
    {
        private readonly SemaphoreSlim _slots = new(2);

        public async Task<NormalizedAudio?> ConvertAsync(Stream source, CancellationToken cancellationToken)
        {
            await _slots.WaitAsync(cancellationToken);
            try
            {
                return await ConvertFileAsync(source, cancellationToken);
            }
            catch (Win32Exception exception)
            {
                logger.LogError(exception, "No se pudo iniciar FFmpeg. Comprueba AudioProcessing:FfmpegPath.");
                throw new InvalidOperationException("El procesador de audio no está disponible.", exception);
            }
            catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
            {
                logger.LogWarning("Se agotó el tiempo de procesamiento de una nota de voz.");
                return null;
            }
            finally
            {
                _slots.Release();
            }
        }

        private async Task<NormalizedAudio?> ConvertFileAsync(Stream source, CancellationToken cancellationToken)
        {
            DirectoryInfo directory = Directory.CreateTempSubdirectory("recuerdos-audio-");
            string inputPath = Path.Combine(directory.FullName, "input");
            try
            {
                await using (FileStream file = File.Create(inputPath))
                {
                    await source.CopyToAsync(file, cancellationToken);
                }

                ProcessStartInfo start = new(configuration["AudioProcessing:FfmpegPath"] ?? "ffmpeg")
                {
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    RedirectStandardOutput = true,
                    RedirectStandardError = true,
                };
                foreach (string? argument in new[] { "-nostdin", "-v", "error", "-threads", "1", "-max_alloc", "67108864",
                    "-protocol_whitelist", "file,pipe", "-format_whitelist", "aac,aiff,flac,matroska,webm,mov,mp3,ogg,wav",
                    "-i", inputPath, "-map", "0:a:0", "-vn", "-sn", "-dn", "-t", "120.01", "-ac", "1", "-ar", "22050",
                    "-c:a", "pcm_s16le", "-f", "s16le", "pipe:1" })
                {
                    start.ArgumentList.Add(argument);
                }

                using Process process = Process.Start(start) ?? throw new InvalidOperationException("No se pudo iniciar FFmpeg.");
                using CancellationTokenSource timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
                timeout.CancelAfter(TimeSpan.FromSeconds(30));
                using MemoryStream pcm = new();
                try
                {
                    await Task.WhenAll(process.StandardOutput.BaseStream.CopyToAsync(pcm, timeout.Token),
                        process.StandardError.BaseStream.CopyToAsync(Stream.Null, timeout.Token), process.WaitForExitAsync(timeout.Token));
                }
                catch (OperationCanceledException)
                {
                    try { process.Kill(entireProcessTree: true); }
                    catch (InvalidOperationException) { }
                    await process.WaitForExitAsync(CancellationToken.None);
                    throw;
                }

                decimal duration = pcm.Length / 44100m;
                if (process.ExitCode != 0 || pcm.Length == 0 || duration > ArtworkVoiceNote.MaxSeconds)
                {
                    return null;
                }

                byte[] content = new byte[44 + pcm.Length];
                "RIFF"u8.CopyTo(content);
                BinaryPrimitives.WriteInt32LittleEndian(content.AsSpan(4), content.Length - 8);
                "WAVEfmt "u8.CopyTo(content.AsSpan(8));
                BinaryPrimitives.WriteInt32LittleEndian(content.AsSpan(16), 16);
                BinaryPrimitives.WriteInt16LittleEndian(content.AsSpan(20), 1);
                BinaryPrimitives.WriteInt16LittleEndian(content.AsSpan(22), 1);
                BinaryPrimitives.WriteInt32LittleEndian(content.AsSpan(24), 22050);
                BinaryPrimitives.WriteInt32LittleEndian(content.AsSpan(28), 44100);
                BinaryPrimitives.WriteInt16LittleEndian(content.AsSpan(32), 2);
                BinaryPrimitives.WriteInt16LittleEndian(content.AsSpan(34), 16);
                "data"u8.CopyTo(content.AsSpan(36));
                BinaryPrimitives.WriteInt32LittleEndian(content.AsSpan(40), (int)pcm.Length);
                pcm.Position = 0;
                _ = await pcm.ReadAsync(content.AsMemory(44), cancellationToken);
                return new NormalizedAudio(content, Math.Round(duration, 6));
            }
            finally
            {
                File.Delete(inputPath);
                directory.Delete();
            }
        }

        public void Dispose()
        {
            _slots.Dispose();
        }
    }
}
