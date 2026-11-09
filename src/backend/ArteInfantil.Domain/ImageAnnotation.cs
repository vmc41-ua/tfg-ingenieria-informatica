namespace ArteInfantil.Domain
{
    public sealed class ImageAnnotation(Guid photoId, string label, decimal x, decimal y, decimal width, decimal height)
    {
        public const int LabelMaxLength = 100;

        public Guid Id { get; private set; } = Guid.NewGuid();
        public Guid PhotoId { get; private set; } = photoId;
        public string Label { get; private set; } = label;
        public decimal X { get; private set; } = x;
        public decimal Y { get; private set; } = y;
        public decimal Width { get; private set; } = width;
        public decimal Height { get; private set; } = height;
    }
}
