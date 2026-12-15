using LumiSave.Application.Calculation;
using LumiSave.Application.DTOs.Calculator;

namespace LumiSave.Tests.Calculation;

public class SmartHomeSavingsCalculatorTests
{
    private static readonly EpsTariff Tariff = EpsTariff.Default;
    private const decimal Co2 = 0.417m;

    private static SmartHomeCalculatorInputDto Single() => new()
    {
        TariffType = TariffTypes.Single,
        ApprovedPowerKw = 6.9m
    };

    [Fact]
    public void Standby_cost_is_not_counted_as_a_saving()
    {
        // A cable box on standby: 22 W * 24 h * 365 / 1000 = 192.72 kWh a year
        var input = Single();
        input.Standby = new() { Devices = [new() { DeviceType = "CableBoxDVR", Quantity = 1 }] };

        var r = SmartHomeSavingsCalculator.Calculate(input, Tariff, Co2);

        Assert.Equal(192.72m, r.StandbyResult!.TotalAnnualKwh);
        Assert.Equal(Math.Round(192.72m * 8.4119m, 2), r.StandbyResult.TotalAnnualCostRsd);
        Assert.Equal(0m, r.TotalAnnualSavingsRsd); // nothing is switched off yet
    }

    [Fact]
    public void Smart_plugs_remove_80_percent_of_the_covered_standby()
    {
        var input = Single();
        input.Standby = new()
        {
            Devices =
            [
                new() { DeviceType = "CableBoxDVR", Quantity = 1 },   // 192.72 kWh, covered
                new() { DeviceType = "WifiRouter", Quantity = 1 }     // 65.70 kWh, stays on
            ]
        };
        input.SmartPlug = new() { DeviceTypes = ["CableBoxDVR"], SmartPlugCount = 1, SmartPlugPriceRsd = 1800m };

        var r = SmartHomeSavingsCalculator.Calculate(input, Tariff, Co2);

        // 192.72 * 0.8 = 154.176 kWh a year, all in the green zone
        Assert.Equal(154.18m, r.SmartPlugResult!.EliminatedAnnualKwh);
        Assert.Equal(Math.Round(154.176m * 8.4119m, 2), r.TotalAnnualSavingsRsd);
        Assert.Equal(1800m, r.TotalInvestmentRsd);
        Assert.Equal(Math.Round(154.176m * Co2, 2), r.Co2ReductionKgPerYear);
    }

    [Fact]
    public void Lighting_automation_shares_are_capped_at_60_percent()
    {
        var input = Single();
        input.LightingAutomation = new()
        {
            MonthlyLightingKwh = 100m,
            AutomationTypes = ["MotionSensor", "Schedule", "DaylightHarvesting", "Geofencing", "SceneControl"],
            EquipmentCostRsd = 5000m
        };

        var r = SmartHomeSavingsCalculator.Calculate(input, Tariff, Co2);

        Assert.Equal(60m, r.LightingAutomationResult!.TotalSavingsPercent);
        Assert.Equal(720m, r.LightingAutomationResult.AnnualSavingsKwh); // 100 * 0.6 * 12
    }

    [Fact]
    public void Thermostat_saves_on_the_heating_bill()
    {
        var input = Single();
        input.Thermostat = new()
        {
            HeatingType = "Gas", CurrentThermostatType = "Mechanical",
            MonthlyHeatingCostRsd = 10000m, ZoneCount = 2, SmartThermostatPriceRsd = 15000m
        };

        var r = SmartHomeSavingsCalculator.Calculate(input, Tariff, Co2);

        Assert.Equal(24000m, r.ThermostatResult!.AnnualSavingsRsd); // 120,000 * 20 %
        Assert.Equal(30000m, r.ThermostatResult.InvestmentRsd);
        Assert.Equal(15, r.ThermostatResult.PaybackMonths);
    }

    [Fact]
    public void A_smart_thermostat_needs_no_new_investment()
    {
        var input = Single();
        input.Thermostat = new() { HeatingType = "Electric", CurrentThermostatType = "Smart", MonthlyHeatingCostRsd = 8000m };

        var r = SmartHomeSavingsCalculator.Calculate(input, Tariff, Co2);

        Assert.Equal(0m, r.ThermostatResult!.InvestmentRsd);
        Assert.Equal(0m, r.ThermostatResult.AnnualSavingsRsd);
    }

    [Fact]
    public void A_fully_equipped_home_scores_100()
    {
        var input = Single();
        input.HasLedLighting = true;
        input.Standby = new() { Devices = [new() { DeviceType = "Television", Quantity = 1 }] };
        input.SmartPlug = new() { DeviceTypes = ["Television"], SmartPlugCount = 1 };
        input.Thermostat = new() { HeatingType = "Gas", CurrentThermostatType = "Smart", MonthlyHeatingCostRsd = 1000m };
        input.LightingAutomation = new()
        {
            MonthlyLightingKwh = 50m,
            AutomationTypes = ["MotionSensor", "Schedule", "DaylightHarvesting", "Geofencing", "SceneControl"]
        };

        var r = SmartHomeSavingsCalculator.Calculate(input, Tariff, Co2);

        Assert.Equal(100, r.SmartHomeScore);
        Assert.Equal("A", r.ScoreGrade);
    }

    [Fact]
    public void Saving_in_a_red_zone_household_is_priced_at_the_red_rate()
    {
        var input = Single();
        input.HouseholdMonthlyKwhHigh = 1500m;
        input.LightingAutomation = new() { MonthlyLightingKwh = 100m, AutomationTypes = ["SceneControl"] }; // 10 %

        var r = SmartHomeSavingsCalculator.Calculate(input, Tariff, Co2);

        // 10 kWh a month less, all at the red single rate
        Assert.Equal(Math.Round(10m * 12m * 25.2356m, 2), r.TotalAnnualSavingsRsd);
        Assert.Equal(EpsZones.Red, r.Bill.ZoneBefore);
    }
}
