using LumiSave.Application.Calculation;
using LumiSave.Application.DTOs.Calculator;

namespace LumiSave.Tests.Calculation;

public class LedSavingsCalculatorTests
{
    private static readonly EpsTariff Tariff = EpsTariff.Default;
    private const decimal Co2 = 0.417m;

    private static LedCalculatorInputDto SingleTariff(params LightingGroupInputDto[] groups) => new()
    {
        TariffType = TariffTypes.Single,
        ApprovedPowerKw = 6.9m,
        LightingGroups = groups.ToList()
    };

    private static LightingGroupInputDto Group(string type, int watts, int count, decimal hours) => new()
    {
        RoomName = "Room", BulbType = type, WattageOld = watts, BulbCount = count, DailyUsageHours = hours
    };

    [Theory]
    [InlineData("Incandescent", 60, 8)]
    [InlineData("Incandescent", 100, 14)]
    [InlineData("Halogen", 50, 7)]
    [InlineData("T8Fluorescent", 36, 18)]
    public void Listed_wattages_map_to_the_table(string type, int oldW, int ledW)
        => Assert.Equal(ledW, LedSavingsCalculator.LedEquivalent(type, oldW));

    [Fact]
    public void Unlisted_wattage_is_scaled_from_the_closest_entry()
        // 65 W incandescent: closest is 60 W → 8 W, scaled 8 * 65 / 60 = 8.67 → 9 W
        => Assert.Equal(9, LedSavingsCalculator.LedEquivalent("Incandescent", 65));

    [Fact]
    public void Ten_60W_bulbs_for_5_hours_in_the_green_zone()
    {
        // old: 60 W * 10 * 5 h * 365 / 1000 = 1,095 kWh/year; LED: 8 W → 146 kWh/year
        // saving 949 kWh/year, all in the green zone at 8.4119 RSD/kWh = 7,982.89 RSD/year
        var r = LedSavingsCalculator.Calculate(SingleTariff(Group("Incandescent", 60, 10, 5m)), Tariff, Co2);

        Assert.Equal(1095m, r.TotalCurrentAnnualKwh);
        Assert.Equal(146m, r.TotalLedAnnualKwh);
        Assert.Equal(949m, r.TotalAnnualSavingsKwh);
        Assert.Equal(Math.Round(949m * 8.4119m, 2), r.TotalAnnualSavingsRsd);
        Assert.Equal(6900m, r.TotalInvestmentRsd);              // 10 * 690 RSD
        Assert.Equal(11, r.PaybackMonths);                      // 6,900 / (7,982.89 / 12) = 10.4
        Assert.Equal(Math.Round(949m * Co2, 2), r.Co2ReductionKgPerYear);
        Assert.Equal(EpsZones.Green, r.Bill.ZoneBefore);
    }

    [Fact]
    public void Same_lighting_saves_more_in_a_household_in_the_blue_zone()
    {
        var lighting = Group("Incandescent", 60, 10, 5m);
        var alone = LedSavingsCalculator.Calculate(SingleTariff(lighting), Tariff, Co2);

        var inBlueZone = SingleTariff(lighting);
        inBlueZone.HouseholdMonthlyKwhHigh = 600m; // the bill shows 600 kWh a month
        var big = LedSavingsCalculator.Calculate(inBlueZone, Tariff, Co2);

        // 79.08 kWh/month saved, priced at the blue rate instead of the green one
        Assert.Equal(EpsZones.Blue, big.Bill.ZoneBefore);
        Assert.Equal(Math.Round(949m * 12.6178m, 2), big.TotalAnnualSavingsRsd);
        Assert.True(big.TotalAnnualSavingsRsd > alone.TotalAnnualSavingsRsd);
    }

    [Fact]
    public void Dual_tariff_prices_night_hours_at_the_low_rate()
    {
        var input = new LedCalculatorInputDto
        {
            TariffType = TariffTypes.Dual,
            ApprovedPowerKw = 6.9m,
            LightingGroups =
            [
                new() { BulbType = "Incandescent", WattageOld = 100, BulbCount = 1,
                        DailyUsageHoursHighTariff = 0m, DailyUsageHoursLowTariff = 10m }
            ]
        };

        var r = LedSavingsCalculator.Calculate(input, Tariff, Co2);

        // (100 - 14) W * 10 h * 365 / 1000 = 313.9 kWh, all at the green night rate 2.4034
        Assert.Equal(313.9m, r.TotalAnnualSavingsKwh);
        Assert.Equal(Math.Round(313.9m * 2.4034m, 2), r.TotalAnnualSavingsRsd);
    }

    [Fact]
    public void Group_savings_add_up_to_the_total()
    {
        var r = LedSavingsCalculator.Calculate(
            SingleTariff(Group("Incandescent", 100, 4, 6m), Group("Halogen", 50, 6, 3m)), Tariff, Co2);

        Assert.Equal(r.TotalAnnualSavingsRsd, r.GroupResults.Sum(g => g.AnnualSavingsRsd), 1);
    }

    [Fact]
    public void Ten_year_projection_starts_with_the_investment()
    {
        var rows = LedSavingsCalculator.TenYearProjection(annualSavings: 1000m, investment: 1500m, annualCostWithout: 5000m);

        Assert.Equal(10, rows.Count);
        Assert.Equal(-500m, rows[0].CumulativeSavingsRsd);
        Assert.Equal(8500m, rows[9].CumulativeSavingsRsd);
        Assert.Equal(50000m, rows[9].CumulativeCostWithout);
        Assert.Equal(1500m + 4000m * 10, rows[9].CumulativeCostWith);
    }
}
