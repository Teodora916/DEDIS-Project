namespace LumiSave.Domain.Interfaces;

/// <summary>Runs several repository calls in one database transaction (all repositories share the scoped context).</summary>
public interface IUnitOfWork
{
    Task ExecuteInTransactionAsync(Func<CancellationToken, Task> work, CancellationToken ct = default);
}
