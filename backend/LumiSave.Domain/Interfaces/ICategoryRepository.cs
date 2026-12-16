using LumiSave.Domain.Entities;

namespace LumiSave.Domain.Interfaces;

public interface ICategoryRepository : IRepository<Category>
{
    /// <summary>Active categories in display order, each with its number of active products.</summary>
    Task<IReadOnlyList<(Category Category, int ProductCount)>> GetActiveWithProductCountsAsync(CancellationToken ct = default);

    Task<Category?> GetBySlugAsync(string slug, CancellationToken ct = default);
}
