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
    Task<SystemSettingDto> UpdateAsync(Guid id, string value, CancellationToken ct = default);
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

    public async Task<SystemSettingDto> UpdateAsync(Guid id, string value, CancellationToken ct = default)
    {
        var setting = await _repo.GetByIdAsync(id, ct)
            ?? throw new NotFoundException("Setting", id);

        value = value.Trim();
        if (setting.Type is "decimal" or "int")
        {
            // Settings are always stored with an invariant decimal point, so "8,41" and "8.41" both work
            if (!TryParseDecimal(value, out var number) || number < 0)
                throw new ValidationException([$"'{setting.Key}' must be a non-negative number."]);
            if (setting.Type == "int" && number != decimal.Truncate(number))
                throw new ValidationException([$"'{setting.Key}' must be a whole number."]);
            value = number.ToString(CultureInfo.InvariantCulture);
        }

        setting.Value = value;
        setting.UpdatedAt = DateTime.UtcNow;
        await _repo.UpdateAsync(setting, ct);
        return setting.ToDto();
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
