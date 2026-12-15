using LumiSave.Domain.Entities;

namespace LumiSave.Domain.Interfaces;

public interface ISystemSettingRepository : IRepository<SystemSetting>
{
    Task<SystemSetting?> GetByKeyAsync(string key, CancellationToken ct = default);
    Task<IReadOnlyList<SystemSetting>> GetAllOrderedAsync(CancellationToken ct = default);
}
