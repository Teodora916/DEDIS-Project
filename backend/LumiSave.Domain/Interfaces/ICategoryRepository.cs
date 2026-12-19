using LumiSave.Domain.Entities;

namespace LumiSave.Domain.Interfaces;

public interface ICategoryRepository : IRepository<Category>
{
    /// <summary>Active categories in display order, each with its number of active products.</summary>
    Task<IReadOnlyList<(Category Category, int ProductCount)>> GetActiveWithProductCountsAsync(CancellationToken ct = default);

    Task<Category?> GetBySlugAsync(string slug, CancellationToken ct = default);

    /// <summary>All categories in display order with their number of products: all of them and the active ones.</summary>
    Task<IReadOnlyList<(Category Category, int ProductCount, int ActiveProductCount)>> GetAllWithCountsAsync(CancellationToken ct = default);

    Task<bool> SlugExistsAsync(string slug, Guid? exceptId = null, CancellationToken ct = default);

    /// <summary>True when any product, active or not, belongs to the category.</summary>
    Task<bool> HasProductsAsync(Guid categoryId, CancellationToken ct = default);
}
