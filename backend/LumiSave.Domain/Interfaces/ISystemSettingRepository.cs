using LumiSave.Domain.Entities;

namespace LumiSave.Domain.Interfaces;

public interface ISystemSettingRepository : IRepository<SystemSetting>
{
    Task<SystemSetting?> GetByKeyAsync(string key, CancellationToken ct = default);
    Task<IReadOnlyList<SystemSetting>> GetAllOrderedAsync(CancellationToken ct = default);

    /// <summary>Writes new values of existing keys in one save, so either all of them change or none.</summary>
    Task SaveValuesAsync(IReadOnlyDictionary<string, string> values, DateTime updatedAt, CancellationToken ct = default);
}
