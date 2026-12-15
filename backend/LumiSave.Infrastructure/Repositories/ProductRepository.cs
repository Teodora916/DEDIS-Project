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
}
