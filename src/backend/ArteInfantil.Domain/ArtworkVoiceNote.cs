namespace ArteInfantil.Domain
{
    public sealed class ArtworkVoiceNote
    {
        public const int MaxBytes = 10 * 1024 * 1024;
        public const int MaxSeconds = 120;

        public ArtworkVoiceNote(Guid artworkId, byte[] content, decimal durationSeconds)
        {
            if (artworkId == Guid.Empty || content.Length <= 44 || content.Length > MaxBytes || durationSeconds <= 0 || durationSeconds > MaxSeconds)
            {
                throw new ArgumentException("La nota de voz debe contener audio válido de hasta dos minutos y 10 MiB.");
            }

            ArtworkId = artworkId;
            Content = content;
            DurationSeconds = durationSeconds;
        }

        public Guid ArtworkId { get; private set; }
        public byte[] Content { get; private set; }
        public decimal DurationSeconds { get; private set; }
    }
}
