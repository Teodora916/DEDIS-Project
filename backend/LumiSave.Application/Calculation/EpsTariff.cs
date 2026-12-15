namespace LumiSave.Application.Calculation;

/// <summary>How the household is billed: two rates (day/night), one rate, or a custom flat price.</summary>
public static class TariffTypes
{
    public const string Dual = "Dual";
    public const string Single = "Single";
    public const string Custom = "Custom";

    public static readonly string[] All = [Dual, Single, Custom];
}

/// <summary>EPS consumption zones (green, blue, red).</summary>
public static class EpsZones
{
    public const string Green = "Green";
    public const string Blue = "Blue";
    public const string Red = "Red";

    public static readonly string[] All = [Green, Blue, Red];
}

/// <summary>Prices of one zone in RSD per kWh.</summary>
public sealed record EpsZoneRates(decimal HighRate, decimal LowRate, decimal SingleRate);

/// <summary>
/// The EPS block tariff for households. All values come from SystemSettings, so the admin
/// can update them when EPS changes its price list (FR-18).
/// </summary>
public sealed record EpsTariff(
    decimal GreenZoneLimitKwh,
    decimal BlueZoneLimitKwh,
    EpsZoneRates Green,
    EpsZoneRates Blue,
    EpsZoneRates Red,
    decimal FixedChargePerKw,
    decimal MeteringPointFeeRsd)
{
    public EpsZoneRates RatesFor(string zone) => zone switch
    {
        EpsZones.Green => Green,
        EpsZones.Blue => Blue,
        EpsZones.Red => Red,
        _ => throw new ArgumentOutOfRangeException(nameof(zone), zone, "Unknown EPS zone.")
    };

    /// <summary>Price list in force when the project was written; used for seeding and tests.</summary>
    public static EpsTariff Default { get; } = new(
        GreenZoneLimitKwh: 350m,
        BlueZoneLimitKwh: 1200m,
        Green: new EpsZoneRates(9.6136m, 2.4034m, 8.4119m),
        Blue: new EpsZoneRates(14.4203m, 3.6051m, 12.6178m),
        Red: new EpsZoneRates(28.8407m, 7.2102m, 25.2356m),
        FixedChargePerKw: 60.8947m,
        MeteringPointFeeRsd: 160.67m);
}

/// <summary>Monthly consumption of a household, split into high-rate (day) and low-rate (night) kWh.</summary>
public sealed record MonthlyConsumption(decimal HighTariffKwh, decimal LowTariffKwh)
{
    public decimal TotalKwh => HighTariffKwh + LowTariffKwh;
}

/// <summary>Billing options chosen by the user.</summary>
public sealed record BillingOptions(
    string TariffType,
    decimal ApprovedPowerKw,
    decimal? CustomPricePerKwh = null,
    string? ForcedZone = null);

/// <summary>
/// Simulates a monthly EPS electricity bill. Pure function of its inputs, so it can be unit-tested
/// against real bills without a database.
/// </summary>
public static class EpsBillCalculator
{
    public static decimal FixedCharges(EpsTariff tariff, decimal approvedPowerKw)
        => approvedPowerKw * tariff.FixedChargePerKw + tariff.MeteringPointFeeRsd;

    /// <summary>Monthly bill in RSD: fixed charges plus the energy charge.</summary>
    public static decimal MonthlyBill(EpsTariff tariff, MonthlyConsumption consumption, BillingOptions options)
        => FixedCharges(tariff, options.ApprovedPowerKw) + EnergyCharge(tariff, consumption, options);

    /// <summary>
    /// Energy part of the bill. Consumption fills the green zone first, then blue, then red.
    /// With the dual tariff each zone's kWh are split between the day and night rate in the same
    /// ratio as the whole month. A forced zone prices all kWh at that zone's rates.
    /// </summary>
    public static decimal EnergyCharge(EpsTariff tariff, MonthlyConsumption consumption, BillingOptions options)
    {
        var total = consumption.TotalKwh;
        if (total <= 0) return 0m;

        if (options.TariffType == TariffTypes.Custom)
            return total * (options.CustomPricePerKwh ?? 0m);

        var dual = options.TariffType == TariffTypes.Dual;
        var highShare = consumption.HighTariffKwh / total;

        decimal Price(decimal kwh, EpsZoneRates rates) => dual
            ? kwh * highShare * rates.HighRate + kwh * (1 - highShare) * rates.LowRate
            : kwh * rates.SingleRate;

        if (!string.IsNullOrEmpty(options.ForcedZone))
            return Price(total, tariff.RatesFor(options.ForcedZone));

        var green = Math.Min(total, tariff.GreenZoneLimitKwh);
        var blue = Math.Min(total - green, tariff.BlueZoneLimitKwh - tariff.GreenZoneLimitKwh);
        var red = total - green - blue;

        return Price(green, tariff.Green) + Price(blue, tariff.Blue) + Price(red, tariff.Red);
    }

    /// <summary>The zone a monthly consumption falls into.</summary>
    public static string ZoneOf(EpsTariff tariff, decimal monthlyKwh)
        => monthlyKwh <= tariff.GreenZoneLimitKwh ? EpsZones.Green
         : monthlyKwh <= tariff.BlueZoneLimitKwh ? EpsZones.Blue
         : EpsZones.Red;
}
