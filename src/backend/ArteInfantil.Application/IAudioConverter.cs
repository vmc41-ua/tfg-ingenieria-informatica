namespace ArteInfantil.Application
{
    public interface IAudioConverter
    {
        Task<NormalizedAudio?> ConvertAsync(Stream source, CancellationToken cancellationToken);
    }

    public sealed record NormalizedAudio(byte[] Content, decimal DurationSeconds);
}
