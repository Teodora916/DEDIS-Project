using LumiSave.Domain.Entities;
using LumiSave.Domain.Interfaces;
using LumiSave.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LumiSave.Infrastructure.Repositories;

public class SystemSettingRepository : GenericRepository<SystemSetting>, ISystemSettingRepository
{
    public SystemSettingRepository(AppDbContext context) : base(context) { }

    public async Task<SystemSetting?> GetByKeyAsync(string key, CancellationToken ct = default)
        => await _dbSet.FirstOrDefaultAsync(s => s.Key == key, ct);

    public async Task<IReadOnlyList<SystemSetting>> GetAllOrderedAsync(CancellationToken ct = default)
        => await _dbSet.AsNoTracking().OrderBy(s => s.Key).ToListAsync(ct);

    public async Task SaveValuesAsync(IReadOnlyDictionary<string, string> values, DateTime updatedAt, CancellationToken ct = default)
    {
        var keys = values.Keys.ToList();
        var settings = await _dbSet.Where(s => keys.Contains(s.Key)).ToListAsync(ct);
        foreach (var setting in settings)
        {
            setting.Value = values[setting.Key];
            setting.UpdatedAt = updatedAt;
        }
        await _context.SaveChangesAsync(ct);
    }
}
