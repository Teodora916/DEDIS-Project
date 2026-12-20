using System.Globalization;
using LumiSave.Application.Calculation;
using LumiSave.Application.DTOs.Calculator;
using LumiSave.Application.DTOs.Settings;
using LumiSave.Application.Mappings;
using LumiSave.Domain.Exceptions;
using LumiSave.Domain.Interfaces;

namespace LumiSave.Application.Services;

public interface ISystemSettingService
{
    Task<IReadOnlyList<SystemSettingDto>> GetAllAsync(CancellationToken ct = default);
    /// <summary>
    /// Saves new values of existing settings together, after checking the whole set (FR-18). Unknown keys,
    /// values that are not numbers and broken rules give 422 and nothing is saved.
    /// </summary>
    Task<IReadOnlyList<SystemSettingDto>> UpdateManyAsync(IReadOnlyDictionary<string, string> values, CancellationToken ct = default);
    Task<decimal> GetDecimalAsync(string key, decimal defaultValue, CancellationToken ct = default);

    /// <summary>The EPS price list currently stored in the settings (falls back to the defaults per value).</summary>
    Task<EpsTariff> GetEpsTariffAsync(CancellationToken ct = default);

    /// <summary>Tariff and CO2 factor for display in the calculators.</summary>
    Task<TariffInfoDto> GetTariffInfoAsync(CancellationToken ct = default);

    /// <summary>Delivery cost, free-delivery threshold and VAT rate (falls back to the defaults per value).</summary>
    Task<ShopPricing> GetShopPricingAsync(CancellationToken ct = default);
}

public class SystemSettingService : ISystemSettingService
{
    private readonly ISystemSettingRepository _repo;

    public SystemSettingService(ISystemSettingRepository repo)
    {
        _repo = repo;
    }

    public async Task<IReadOnlyList<SystemSettingDto>> GetAllAsync(CancellationToken ct = default)
        => (await _repo.GetAllOrderedAsync(ct)).Select(s => s.ToDto()).ToList();

    public async Task<IReadOnlyList<SystemSettingDto>> UpdateManyAsync(
        IReadOnlyDictionary<string, string> values, CancellationToken ct = default)
    {
        var settings = (await _repo.GetAllOrderedAsync(ct)).ToDictionary(s => s.Key);
        var errors = new List<string>();
        var changed = new Dictionary<string, string>();

        foreach (var (key, raw) in values)
        {
            if (!settings.TryGetValue(key, out var setting))
            {
                errors.Add($"Unknown setting '{key}'.");
                continue;
            }
            // Stored with an invariant decimal point, so "8,41" and "8.41" both work
            if (!TryParseDecimal(raw?.Trim() ?? string.Empty, out var number))
            {
                errors.Add($"'{key}' must be a number.");
                continue;
            }
            var value = number.ToString(CultureInfo.InvariantCulture);
            if (value != setting.Value) changed[key] = value;
        }
        if (errors.Count > 0) throw new ValidationException(errors);

        // Check the values as they will be after the save, the unchanged ones included
        var merged = settings.Values.ToDictionary(
            s => s.Key,
            s => changed.TryGetValue(s.Key, out var v) ? decimal.Parse(v, CultureInfo.InvariantCulture)
                : TryParseDecimal(s.Value, out var d) ? d : 0m);
        errors = SettingRules.Validate(merged);
        if (errors.Count > 0) throw new ValidationException(errors);

        if (changed.Count > 0)
            await _repo.SaveValuesAsync(changed, DateTime.UtcNow, ct);
        return await GetAllAsync(ct);
    }

    public async Task<ShopPricing> GetShopPricingAsync(CancellationToken ct = default)
    {
        var d = ShopPricing.Default;
        return new ShopPricing(
            await GetDecimalAsync(SettingKeys.ShippingCostRsd, d.ShippingCostRsd, ct),
            await GetDecimalAsync(SettingKeys.FreeShippingThresholdRsd, d.FreeShippingThresholdRsd, ct),
            await GetDecimalAsync(SettingKeys.VatRate, d.VatRate, ct));
    }

    public async Task<decimal> GetDecimalAsync(string key, decimal defaultValue, CancellationToken ct = default)
    {
        var setting = await _repo.GetByKeyAsync(key, ct);
        return setting != null && TryParseDecimal(setting.Value, out var value) ? value : defaultValue;
    }

    public async Task<EpsTariff> GetEpsTariffAsync(CancellationToken ct = default)
    {
        var values = (await _repo.GetAllOrderedAsync(ct))
            .ToDictionary(s => s.Key, s => s.Value);

        decimal Get(string key, decimal fallback)
            => values.TryGetValue(key, out var raw) && TryParseDecimal(raw, out var v) ? v : fallback;

        var d = EpsTariff.Default;
        return new EpsTariff(
            Get(SettingKeys.GreenZoneLimitKwh, d.GreenZoneLimitKwh),
            Get(SettingKeys.BlueZoneLimitKwh, d.BlueZoneLimitKwh),
            new EpsZoneRates(
                Get(SettingKeys.GreenHighRate, d.Green.HighRate),
                Get(SettingKeys.GreenLowRate, d.Green.LowRate),
                Get(SettingKeys.GreenSingleRate, d.Green.SingleRate)),
            new EpsZoneRates(
                Get(SettingKeys.BlueHighRate, d.Blue.HighRate),
                Get(SettingKeys.BlueLowRate, d.Blue.LowRate),
                Get(SettingKeys.BlueSingleRate, d.Blue.SingleRate)),
            new EpsZoneRates(
                Get(SettingKeys.RedHighRate, d.Red.HighRate),
                Get(SettingKeys.RedLowRate, d.Red.LowRate),
                Get(SettingKeys.RedSingleRate, d.Red.SingleRate)),
            Get(SettingKeys.FixedChargePerKw, d.FixedChargePerKw),
            Get(SettingKeys.MeteringPointFeeRsd, d.MeteringPointFeeRsd));
    }

    public async Task<TariffInfoDto> GetTariffInfoAsync(CancellationToken ct = default)
    {
        var t = await GetEpsTariffAsync(ct);
        static ZoneRatesDto Rates(EpsZoneRates r) => new() { HighRate = r.HighRate, LowRate = r.LowRate, SingleRate = r.SingleRate };
        return new TariffInfoDto
        {
            GreenZoneLimitKwh = t.GreenZoneLimitKwh,
            BlueZoneLimitKwh = t.BlueZoneLimitKwh,
            Green = Rates(t.Green),
            Blue = Rates(t.Blue),
            Red = Rates(t.Red),
            FixedChargePerKw = t.FixedChargePerKw,
            MeteringPointFeeRsd = t.MeteringPointFeeRsd,
            Co2FactorKgPerKwh = await GetDecimalAsync(SettingKeys.Co2FactorKgPerKwh, SettingKeys.DefaultCo2FactorKgPerKwh, ct)
        };
    }

    private static bool TryParseDecimal(string raw, out decimal value)
        => decimal.TryParse(raw.Replace(',', '.'), NumberStyles.Number, CultureInfo.InvariantCulture, out value);
}
