using LumiSave.Domain.Entities;
using LumiSave.Domain.Interfaces;
using LumiSave.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LumiSave.Infrastructure.Repositories;

public class ProductRepository : GenericRepository<Product>, IProductRepository
{
    public ProductRepository(AppDbContext context) : base(context) { }

    // The global query filter on Product already hides inactive products
    private IQueryable<Product> WithListData()
        => _dbSet.AsNoTracking().Include(p => p.Category).Include(p => p.Reviews).AsSplitQuery();

    public async Task<(IReadOnlyList<Product> Items, int TotalCount)> GetPagedAsync(
        ProductQuery q, CancellationToken ct = default)
    {
        var query = _dbSet.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(q.Search))
        {
            var pattern = $"%{EscapeLike(q.Search.Trim())}%";
            query = query.Where(p =>
                EF.Functions.ILike(p.Name, pattern, "\\") ||
                EF.Functions.ILike(p.Description, pattern, "\\") ||
                EF.Functions.ILike(p.SKU, pattern, "\\") ||
                (p.Brand != null && EF.Functions.ILike(p.Brand, pattern, "\\")));
        }
        if (!string.IsNullOrWhiteSpace(q.CategorySlug))
            query = query.Where(p => p.Category.Slug == q.CategorySlug);
        if (q.MinPrice.HasValue)
            query = query.Where(p => p.Price >= q.MinPrice.Value);
        if (q.MaxPrice.HasValue)
            query = query.Where(p => p.Price <= q.MaxPrice.Value);
        if (q.IsSmartDevice.HasValue)
            query = query.Where(p => p.IsSmartDevice == q.IsSmartDevice.Value);
        if (!string.IsNullOrWhiteSpace(q.SmartProtocol))
            query = query.Where(p => p.SmartProtocol == q.SmartProtocol);
        if (!string.IsNullOrWhiteSpace(q.BulbType))
            query = query.Where(p => p.BulbType == q.BulbType);
        if (q.InStockOnly)
            query = query.Where(p => p.StockQuantity > 0);

        var total = await query.CountAsync(ct);

        query = q.Sort switch
        {
            ProductSort.PriceAsc => query.OrderBy(p => p.Price).ThenBy(p => p.Name),
            ProductSort.PriceDesc => query.OrderByDescending(p => p.Price).ThenBy(p => p.Name),
            ProductSort.Name => query.OrderBy(p => p.Name),
            ProductSort.Newest => query.OrderByDescending(p => p.CreatedAt).ThenBy(p => p.Name),
            ProductSort.Rating => query
                .OrderByDescending(p => p.Reviews.Average(r => (double?)r.Rating) ?? 0)
                .ThenByDescending(p => p.Reviews.Count)
                .ThenBy(p => p.Name),
            _ => query.OrderByDescending(p => p.IsFeatured).ThenByDescending(p => p.CreatedAt).ThenBy(p => p.Name)
        };

        var items = await query
            .Include(p => p.Category)
            .Include(p => p.Reviews)
            .AsSplitQuery()
            .Skip((q.Page - 1) * q.PageSize)
            .Take(q.PageSize)
            .ToListAsync(ct);
        return (items, total);
    }

    public async Task<Product?> GetDetailsByIdAsync(Guid id, CancellationToken ct = default)
        => await WithListData().FirstOrDefaultAsync(p => p.Id == id, ct);

    public async Task<Product?> GetDetailsBySlugAsync(string slug, CancellationToken ct = default)
        => await WithListData().FirstOrDefaultAsync(p => p.Slug == slug, ct);

    public async Task<IReadOnlyList<Product>> GetActiveByIdsAsync(IEnumerable<Guid> ids, CancellationToken ct = default)
    {
        var list = ids.Distinct().ToList();
        return await _dbSet.AsNoTracking().Where(p => list.Contains(p.Id)).ToListAsync(ct);
    }

    public async Task<bool> DecreaseStockAsync(Guid productId, int quantity, CancellationToken ct = default)
    {
        var products = _dbSet.IgnoreQueryFilters().Where(p => p.Id == productId);
        var updated = await products
            .Where(p => p.StockQuantity >= quantity)
            .ExecuteUpdateAsync(s => s
                .SetProperty(p => p.StockQuantity, p => p.StockQuantity - quantity)
                .SetProperty(p => p.UpdatedAt, DateTime.UtcNow), ct);
        if (updated == 1) return true;

        // Sold more than was left (two customers paid for the last pieces at once)
        await products.ExecuteUpdateAsync(s => s
            .SetProperty(p => p.StockQuantity, 0)
            .SetProperty(p => p.UpdatedAt, DateTime.UtcNow), ct);
        return false;
    }

    /// <summary>Makes user input literal inside an ILIKE pattern (escape character: backslash).</summary>
    private static string EscapeLike(string value)
        => value.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");

    public async Task<IReadOnlyList<Product>> GetLedReplacementsAsync(
        string bulbType, int wattageOld, int take, CancellationToken ct = default)
        => await WithListData()
            .Where(p => p.BulbType == bulbType && p.WattageLed != null && p.WattageOld != null)
            .OrderBy(p => Math.Abs(p.WattageOld!.Value - wattageOld))
            .ThenBy(p => p.Price)
            .Take(take)
            .ToListAsync(ct);

    public async Task<IReadOnlyList<Product>> GetSmartDevicesByCategoryAsync(
        string smartHomeCategory, int take, CancellationToken ct = default)
        => await WithListData()
            .Where(p => p.IsSmartDevice && p.SmartHomeCategory == smartHomeCategory)
            .OrderByDescending(p => p.IsFeatured)
            .ThenBy(p => p.Price)
            .Take(take)
            .ToListAsync(ct);

    // ----- Administration: inactive products are included (IgnoreQueryFilters) -----

    private IQueryable<Product> AllProducts() => _dbSet.IgnoreQueryFilters();

    public async Task<(IReadOnlyList<Product> Items, int TotalCount)> GetAdminPagedAsync(
        AdminProductQuery q, CancellationToken ct = default)
    {
        var query = AllProducts().AsNoTracking();

        if (!string.IsNullOrWhiteSpace(q.Search))
        {
            var pattern = $"%{EscapeLike(q.Search.Trim())}%";
            query = query.Where(p =>
                EF.Functions.ILike(p.Name, pattern, "\\") ||
                EF.Functions.ILike(p.SKU, pattern, "\\") ||
                (p.Brand != null && EF.Functions.ILike(p.Brand, pattern, "\\")));
        }
        if (q.CategoryId.HasValue)
            query = query.Where(p => p.CategoryId == q.CategoryId.Value);
        if (q.IsActive.HasValue)
            query = query.Where(p => p.IsActive == q.IsActive.Value);
        if (q.LowStockOnly)
            query = query.Where(p => p.StockQuantity <= p.LowStockThreshold);

        var total = await query.CountAsync(ct);
        var items = await query
            .Include(p => p.Category)
            .OrderBy(p => p.Name).ThenBy(p => p.SKU)
            .Skip((q.Page - 1) * q.PageSize)
            .Take(q.PageSize)
            .ToListAsync(ct);
        return (items, total);
    }

    public async Task<Product?> GetAdminDetailsAsync(Guid id, CancellationToken ct = default)
        => await AllProducts().AsNoTracking().Include(p => p.Category).FirstOrDefaultAsync(p => p.Id == id, ct);

    public async Task<Product?> GetForUpdateAsync(Guid id, CancellationToken ct = default)
        => await AllProducts().FirstOrDefaultAsync(p => p.Id == id, ct);

    public async Task<bool> SlugExistsAsync(string slug, Guid? exceptId = null, CancellationToken ct = default)
        => await AllProducts().AnyAsync(p => p.Slug == slug && p.Id != exceptId, ct);

    public async Task<bool> SkuExistsAsync(string sku, Guid? exceptId = null, CancellationToken ct = default)
        => await AllProducts().AnyAsync(p => p.SKU == sku && p.Id != exceptId, ct);

    public async Task<int?> AdjustStockAsync(Guid productId, int change, CancellationToken ct = default)
    {
        var product = AllProducts().Where(p => p.Id == productId);
        var updated = await product
            .Where(p => p.StockQuantity + change >= 0)
            .ExecuteUpdateAsync(s => s
                .SetProperty(p => p.StockQuantity, p => p.StockQuantity + change)
                .SetProperty(p => p.UpdatedAt, DateTime.UtcNow), ct);
        if (updated == 0) return null;
        return await product.AsNoTracking().Select(p => p.StockQuantity).FirstAsync(ct);
    }
}
