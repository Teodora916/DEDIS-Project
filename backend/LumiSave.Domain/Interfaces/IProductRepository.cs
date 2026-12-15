using LumiSave.Domain.Entities;

namespace LumiSave.Domain.Interfaces;

public interface IProductRepository : IRepository<Product>
{
    /// <summary>Active LED products that replace the given bulb, closest old wattage first.</summary>
    Task<IReadOnlyList<Product>> GetLedReplacementsAsync(string bulbType, int wattageOld, int take, CancellationToken ct = default);

    /// <summary>Active smart devices of one smart-home category (SmartPlug, Thermostat, ...).</summary>
    Task<IReadOnlyList<Product>> GetSmartDevicesByCategoryAsync(string smartHomeCategory, int take, CancellationToken ct = default);
}
