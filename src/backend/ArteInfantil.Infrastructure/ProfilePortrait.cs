namespace ArteInfantil.Infrastructure
{
    public sealed class AccountPortrait
    {
        public Guid AccountId { get; set; }
        public byte[] Content { get; set; } = [];
        public string MediaType { get; set; } = "image/png";
    }

    public sealed class ChildPortrait
    {
        public Guid ProfileId { get; set; }
        public byte[] Content { get; set; } = [];
        public string MediaType { get; set; } = "image/png";
    }
}
