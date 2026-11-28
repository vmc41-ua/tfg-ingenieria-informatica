namespace ArteInfantil.Domain
{
    public sealed class ChildProfile(Guid ownerId, string name, DateOnly birthDate)
    {
        public Guid Id { get; private set; } = Guid.NewGuid();
        public Guid OwnerId { get; private set; } = ownerId;
        public string Name { get; private set; } = name;
        public DateOnly BirthDate { get; private set; } = birthDate;

        public string Avatar { get; private set; } = "initials";
        public string Color { get; private set; } = "lavender";
        public Guid? PhotoVersion { get; private set; }
        public void SetPhoto(Guid? version)
        {
            PhotoVersion = version;
        }

        public void SetAppearance(string avatar, string color)
        {
            if (!new[] { "initials", "unicorn", "dinosaur", "butterfly", "star", "rocket" }.Contains(avatar) ||
                !new[] { "lavender", "peach", "sky", "mint", "rose", "sand" }.Contains(color))
            {
                throw new ArgumentException("Elige un avatar y un color de la lista.");
            }

            Avatar = avatar; Color = color;
        }

        public void Update(string name, DateOnly birthDate)
        {
            Name = name;
            BirthDate = birthDate;
        }
    }
}
