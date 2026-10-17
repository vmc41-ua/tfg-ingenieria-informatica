namespace ArteInfantil.Domain;

public sealed class ChildProfile(Guid ownerId, string name, DateOnly birthDate)
{
    public Guid Id { get; private set; } = Guid.NewGuid();
    public Guid OwnerId { get; private set; } = ownerId;
    public string Name { get; private set; } = name;
    public DateOnly BirthDate { get; private set; } = birthDate;

    public void Update(string name, DateOnly birthDate)
    {
        Name = name;
        BirthDate = birthDate;
    }
}
