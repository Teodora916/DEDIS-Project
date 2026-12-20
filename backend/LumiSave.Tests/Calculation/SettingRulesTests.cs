using LumiSave.Application.Calculation;

namespace LumiSave.Tests.Calculation;

/// <summary>The admin may change the tariff (FR-18), but only to a set of values the calculators can use.</summary>
public class SettingRulesTests
{
    private static Dictionary<string, decimal> Defaults()
    {
        var t = EpsTariff.Default;
        var shop = ShopPricing.Default;
        return new()
        {
            [SettingKeys.Co2FactorKgPerKwh] = SettingKeys.DefaultCo2FactorKgPerKwh,
            [SettingKeys.GreenZoneLimitKwh] = t.GreenZoneLimitKwh,
            [SettingKeys.BlueZoneLimitKwh] = t.BlueZoneLimitKwh,
            [SettingKeys.GreenHighRate] = t.Green.HighRate,
            [SettingKeys.GreenLowRate] = t.Green.LowRate,
            [SettingKeys.GreenSingleRate] = t.Green.SingleRate,
            [SettingKeys.BlueHighRate] = t.Blue.HighRate,
            [SettingKeys.BlueLowRate] = t.Blue.LowRate,
            [SettingKeys.BlueSingleRate] = t.Blue.SingleRate,
            [SettingKeys.RedHighRate] = t.Red.HighRate,
            [SettingKeys.RedLowRate] = t.Red.LowRate,
            [SettingKeys.RedSingleRate] = t.Red.SingleRate,
            [SettingKeys.FixedChargePerKw] = t.FixedChargePerKw,
            [SettingKeys.MeteringPointFeeRsd] = t.MeteringPointFeeRsd,
            [SettingKeys.ShippingCostRsd] = shop.ShippingCostRsd,
            [SettingKeys.FreeShippingThresholdRsd] = shop.FreeShippingThresholdRsd,
            [SettingKeys.VatRate] = shop.VatRate
        };
    }

    private static List<string> With(params (string Key, decimal Value)[] changes)
    {
        var values = Defaults();
        foreach (var (key, value) in changes) values[key] = value;
        return SettingRules.Validate(values);
    }

    [Fact]
    public void Seeded_defaults_are_valid() => Assert.Empty(SettingRules.Validate(Defaults()));

    [Fact]
    public void A_new_price_list_that_keeps_the_order_is_valid()
        => Assert.Empty(With((SettingKeys.GreenHighRate, 9.10m), (SettingKeys.BlueHighRate, 13.65m), (SettingKeys.RedHighRate, 27.30m)));

    [Fact]
    public void Blue_limit_must_be_above_green_limit()
        => Assert.Contains(With((SettingKeys.BlueZoneLimitKwh, 350m)), e => e.Contains("blue zone limit"));

    [Fact]
    public void Night_rate_must_not_exceed_day_rate()
        => Assert.Contains(With((SettingKeys.GreenLowRate, 99m), (SettingKeys.BlueLowRate, 99m), (SettingKeys.RedLowRate, 99m)),
            e => e.Contains("green zone night rate"));

    [Fact]
    public void Red_zone_must_not_be_cheaper_than_blue()
        => Assert.Contains(With((SettingKeys.RedSingleRate, 1m)), e => e.Contains("red zone rates"));

    [Theory]
    [InlineData(0)]
    [InlineData(2.5)]
    public void Co2_factor_must_be_plausible(decimal factor)
        => Assert.Contains(With((SettingKeys.Co2FactorKgPerKwh, factor)), e => e.Contains("CO2"));

    [Fact]
    public void Vat_is_a_fraction_not_a_percent()
        => Assert.Contains(With((SettingKeys.VatRate, 20m)), e => e.Contains("VAT"));

    [Fact]
    public void Negative_values_are_rejected()
        => Assert.Contains(With((SettingKeys.ShippingCostRsd, -1m)), e => e.Contains("negative"));

    [Fact]
    public void Free_delivery_and_zero_shipping_are_allowed()
        => Assert.Empty(With((SettingKeys.ShippingCostRsd, 0m), (SettingKeys.FreeShippingThresholdRsd, 0m), (SettingKeys.VatRate, 0m)));
}
