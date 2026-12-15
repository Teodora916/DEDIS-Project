using LumiSave.Application.Calculation;

namespace LumiSave.Tests.Calculation;

/// <summary>
/// Sample EPS bills worked out by hand from the EPS household price list
/// (EpsTariff.Default). Each case states the arithmetic, so a failing test shows which step is wrong.
/// </summary>
public class EpsBillCalculatorTests
{
    private static readonly EpsTariff Tariff = EpsTariff.Default;

    [Fact]
    public void Fixed_charges_are_power_charge_plus_metering_fee()
    {
        // 6.9 kW * 60.8947 + 160.67 = 420.17343 + 160.67
        Assert.Equal(580.84343m, EpsBillCalculator.FixedCharges(Tariff, 6.9m));
    }

    [Fact]
    public void Single_tariff_bill_in_green_zone()
    {
        // 300 kWh * 8.4119 = 2,523.57; fixed charges for 6.9 kW = 580.84343
        var bill = EpsBillCalculator.MonthlyBill(Tariff,
            new MonthlyConsumption(300m, 0m),
            new BillingOptions(TariffTypes.Single, 6.9m));

        Assert.Equal(3104.41343m, bill);
    }

    [Fact]
    public void Dual_tariff_bill_crossing_into_blue_zone()
    {
        // 400 kWh day + 100 kWh night = 500 kWh, 80 % day share
        // green 350 kWh: 280 * 9.6136 + 70 * 2.4034  = 2,691.808 + 168.238 = 2,860.046
        // blue  150 kWh: 120 * 14.4203 + 30 * 3.6051 = 1,730.436 + 108.153 = 1,838.589
        // fixed for 11.04 kW: 11.04 * 60.8947 + 160.67 = 832.947488
        var bill = EpsBillCalculator.MonthlyBill(Tariff,
            new MonthlyConsumption(400m, 100m),
            new BillingOptions(TariffTypes.Dual, 11.04m));

        Assert.Equal(2860.046m + 1838.589m + 832.947488m, bill);
    }

    [Fact]
    public void Single_tariff_energy_charge_uses_all_three_zones()
    {
        // green 350 * 8.4119 = 2,944.165; blue 850 * 12.6178 = 10,725.13; red 300 * 25.2356 = 7,570.68
        var energy = EpsBillCalculator.EnergyCharge(Tariff,
            new MonthlyConsumption(1500m, 0m),
            new BillingOptions(TariffTypes.Single, 0m));

        Assert.Equal(21239.975m, energy);
    }

    [Fact]
    public void Forced_zone_prices_all_consumption_at_that_zone()
    {
        // 200 kWh forced into the blue zone: 200 * 12.6178
        var energy = EpsBillCalculator.EnergyCharge(Tariff,
            new MonthlyConsumption(200m, 0m),
            new BillingOptions(TariffTypes.Single, 0m, ForcedZone: EpsZones.Blue));

        Assert.Equal(2523.56m, energy);
    }

    [Fact]
    public void Custom_tariff_uses_one_flat_price()
    {
        var energy = EpsBillCalculator.EnergyCharge(Tariff,
            new MonthlyConsumption(150m, 50m),
            new BillingOptions(TariffTypes.Custom, 0m, CustomPricePerKwh: 10m));

        Assert.Equal(2000m, energy);
    }

    [Fact]
    public void No_consumption_costs_only_the_fixed_charges()
    {
        var bill = EpsBillCalculator.MonthlyBill(Tariff,
            new MonthlyConsumption(0m, 0m),
            new BillingOptions(TariffTypes.Dual, 6.9m));

        Assert.Equal(EpsBillCalculator.FixedCharges(Tariff, 6.9m), bill);
    }

    [Fact]
    public void Saving_the_same_kwh_is_worth_more_in_a_higher_zone()
    {
        // The reason LumiSave models zones at all: 100 kWh saved at the top of the bill are
        // priced at the marginal (highest) zone, not at an average price.
        var options = new BillingOptions(TariffTypes.Single, 6.9m);
        decimal Bill(decimal kwh) => EpsBillCalculator.MonthlyBill(Tariff, new MonthlyConsumption(kwh, 0m), options);

        var savingInGreen = Bill(300m) - Bill(200m);
        var savingFromBlue = Bill(450m) - Bill(350m);

        Assert.Equal(100m * 8.4119m, savingInGreen);
        Assert.Equal(100m * 12.6178m, savingFromBlue);
        Assert.True(savingFromBlue > savingInGreen);
    }

    [Theory]
    [InlineData(0, EpsZones.Green)]
    [InlineData(350, EpsZones.Green)]
    [InlineData(351, EpsZones.Blue)]
    [InlineData(1200, EpsZones.Blue)]
    [InlineData(1201, EpsZones.Red)]
    public void Zone_boundaries_match_the_EPS_limits(int monthlyKwh, string expectedZone)
    {
        Assert.Equal(expectedZone, EpsBillCalculator.ZoneOf(Tariff, monthlyKwh));
    }

    [Fact]
    public void Changed_settings_change_the_bill()
    {
        // An admin raising the green single rate (FR-18) must be reflected immediately
        var raised = Tariff with { Green = Tariff.Green with { SingleRate = 10m } };
        var energy = EpsBillCalculator.EnergyCharge(raised,
            new MonthlyConsumption(100m, 0m),
            new BillingOptions(TariffTypes.Single, 0m));

        Assert.Equal(1000m, energy);
    }
}
