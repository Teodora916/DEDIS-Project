namespace LumiSave.Application.Calculation;

/// <summary>
/// Rules that keep the calculation parameters usable together (FR-18): the EPS block tariff gets dearer from green
/// to red, the cheaper night rate is not above the day rate, and VAT is a fraction.
/// </summary>
public static class SettingRules
{
    public const decimal MaxCo2FactorKgPerKwh = 2m;

    private static readonly (string Zone, string High, string Low, string Single)[] Zones =
    [
        ("green", SettingKeys.GreenHighRate, SettingKeys.GreenLowRate, SettingKeys.GreenSingleRate),
        ("blue", SettingKeys.BlueHighRate, SettingKeys.BlueLowRate, SettingKeys.BlueSingleRate),
        ("red", SettingKeys.RedHighRate, SettingKeys.RedLowRate, SettingKeys.RedSingleRate)
    ];

    /// <summary>Every broken rule, as a message; empty when the set of values is valid.</summary>
    public static List<string> Validate(IReadOnlyDictionary<string, decimal> v)
    {
        var errors = new List<string>();
        decimal Get(string key) => v.TryGetValue(key, out var value) ? value : 0m;

        foreach (var (key, value) in v)
            if (value < 0) errors.Add($"'{key}' must not be negative.");

        if (Get(SettingKeys.GreenZoneLimitKwh) <= 0)
            errors.Add("The green zone limit must be above 0 kWh.");
        if (Get(SettingKeys.BlueZoneLimitKwh) <= Get(SettingKeys.GreenZoneLimitKwh))
            errors.Add("The blue zone limit must be above the green zone limit.");

        foreach (var (zone, high, low, single) in Zones)
        {
            if (Get(high) <= 0 || Get(low) <= 0 || Get(single) <= 0)
                errors.Add($"All {zone} zone rates must be above 0.");
            if (Get(low) > Get(high))
                errors.Add($"The {zone} zone night rate must not be above its day rate.");
        }
        for (var i = 1; i < Zones.Length; i++)
        {
            var (cheaper, current) = (Zones[i - 1], Zones[i]);
            if (Get(current.High) < Get(cheaper.High) || Get(current.Low) < Get(cheaper.Low) || Get(current.Single) < Get(cheaper.Single))
                errors.Add($"The {current.Zone} zone rates must not be below the {cheaper.Zone} zone rates.");
        }

        var co2 = Get(SettingKeys.Co2FactorKgPerKwh);
        if (co2 <= 0 || co2 > MaxCo2FactorKgPerKwh)
            errors.Add($"The CO2 factor must be above 0 and at most {MaxCo2FactorKgPerKwh} kg/kWh.");
        if (Get(SettingKeys.VatRate) >= 1)
            errors.Add("The VAT rate is a fraction: 0.20 means 20 %.");

        return errors;
    }
}
