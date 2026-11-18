namespace ArteInfantil.Domain
{
    public sealed class ArtworkLink
    {
        public ArtworkLink(Guid sketchId, Guid finishedId)
        {
            if (sketchId == Guid.Empty || finishedId == Guid.Empty || sketchId == finishedId)
            {
                throw new ArgumentException("El boceto y la obra posterior deben ser dos obras distintas.");
            }
            SketchId = sketchId;
            FinishedId = finishedId;
        }

        public Guid SketchId { get; private set; }
        public Guid FinishedId { get; private set; }
    }
}
