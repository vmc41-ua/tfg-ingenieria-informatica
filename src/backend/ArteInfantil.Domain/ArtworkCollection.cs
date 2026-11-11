namespace ArteInfantil.Domain
{
    public sealed class ArtworkCollection(Guid ownerId, string name)
    {
        public const int NameMaxLength = 100;

        public Guid Id { get; private set; } = Guid.NewGuid();
        public Guid OwnerId { get; private set; } = ownerId;
        public string Name { get; private set; } = name;

        public void Rename(string name)
        {
            Name = name;
        }
    }
}
