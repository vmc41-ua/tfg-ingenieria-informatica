namespace ArteInfantil.Application
{
    public interface ICollectionArchiveExporter
    {
        Task<Stream?> ExportAsync(Guid accountId, Guid collectionId, CancellationToken cancellationToken);
    }

    public sealed class CollectionArchiveUnavailableException : Exception
    {
        public CollectionArchiveUnavailableException() : base("La colección ha cambiado o falta algún archivo. Actualiza la página e inténtalo de nuevo.") { }
    }
}
