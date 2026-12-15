using LumiSave.Application.DTOs.Calculator;

namespace LumiSave.Application.Calculation;

/// <summary>
/// Smart-home savings (FR-02): standby consumption removed by smart plugs, lighting automations and a
/// smart thermostat. Electricity savings are priced through the EPS bill like the LED calculator;
/// the thermostat saves on the heating bill, whatever the heating source.
/// </summary>
public static class SmartHomeSavingsCalculator
{
    public const string Other = "Other";

    // Standby power in W: average, typical minimum, typical maximum
    public static readonly IReadOnlyDictionary<string, (decimal Avg, decimal Min, decimal Max)> StandbyProfiles =
        new Dictionary<string, (decimal, decimal, decimal)>
        {
            ["Television"]      = (1.5m,  0.5m,  3.0m),
            ["DesktopComputer"] = (10.0m, 5.0m,  15.0m),
            ["Monitor"]         = (2.0m,  0.5m,  5.0m),
            ["CableBoxDVR"]     = (22.0m, 15.0m, 30.0m),
            ["Microwave"]       = (3.5m,  2.0m,  5.0m),
            ["CoffeeMaker"]     = (5.0m,  2.0m,  8.0m),
            ["MobileCharger"]   = (0.3m,  0.1m,  0.5m),
            ["WifiRouter"]      = (7.5m,  5.0m,  10.0m),
            ["HomeTheater"]     = (3.0m,  1.0m,  5.0m),
            ["Printer"]         = (5.5m,  3.0m,  8.0m),
            ["AirConditioner"]  = (12.0m, 5.0m,  20.0m),
            ["WashingMachine"]  = (2.0m,  1.0m,  3.0m),
            ["Dishwasher"]      = (2.5m,  1.5m,  4.0m),
            ["SmartOven"]       = (3.0m,  1.5m,  4.5m),
        };

    // Share of lighting energy each automation saves (min, max); the average is used
    public static readonly IReadOnlyDictionary<string, (decimal Min, decimal Max)> AutomationSavings =
        new Dictionary<string, (decimal, decimal)>
        {
            ["MotionSensor"]       = (0.20m, 0.40m),
            ["Schedule"]           = (0.10m, 0.20m),
            ["DaylightHarvesting"] = (0.15m, 0.30m),
            ["Geofencing"]         = (0.10m, 0.25m),
            ["SceneControl"]       = (0.05m, 0.15m),
        };

    // Saving on the heating bill when a mechanical or digital thermostat is replaced by a smart one
    private static readonly Dictionary<string, decimal> ThermostatSavingFactor = new()
    {
        ["Mechanical-HeatPump"] = 0.22m,
        ["Mechanical-Gas"]      = 0.20m,
        ["Mechanical-Electric"] = 0.25m,
        ["Mechanical-District"] = 0.15m,
        ["Digital-HeatPump"]    = 0.18m,
        ["Digital-Gas"]         = 0.17m,
        ["Digital-Electric"]    = 0.20m,
        ["Digital-District"]    = 0.12m,
    };

    public static readonly string[] HeatingTypes = ["HeatPump", "Gas", "Electric", "District"];
    public static readonly string[] ThermostatTypes = ["Mechanical", "Digital", "Smart"];

    private const decimal SmartPlugStandbyElimination = 0.80m; // plugs cut ~80 % of the covered standby
    private const decimal MaxAutomationShare = 0.60m;          // automations overlap; cap the sum
    private const decimal DefaultDayShare = 2m / 3m;           // without a bill: 16 of 24 h at the higher rate
    private const decimal HighStandbyCostRsd = 2000m;

    // Score: points per module, then scaled to 0–100
    private const int LedPoints = 20, PlugPoints = 20, ThermostatPoints = 25, AutomationPoints = 20;
    private const int MaxPoints = LedPoints + PlugPoints + ThermostatPoints + AutomationPoints;

    public static SmartHomeCalculatorResultDto Calculate(SmartHomeCalculatorInputDto input, EpsTariff tariff, decimal co2FactorKgPerKwh)
    {
        var result = new SmartHomeCalculatorResultDto();
        var dual = input.TariffType == TariffTypes.Dual;
        var options = new BillingOptions(input.TariffType, input.ApprovedPowerKw, input.CustomPricePerKwh, input.ConsumptionZone);

        // 1. Monthly kWh of each module
        var devices = (input.Standby?.Devices ?? []).Select(d =>
        {
            var watts = d.CustomStandbyWatts ?? (StandbyProfiles.TryGetValue(d.DeviceType, out var p) ? p.Avg : 5m);
            return (Device: d, Watts: watts, AnnualKwh: watts * 24m * 365m / 1000m * d.Quantity);
        }).ToList();
        var standbyMonthly = devices.Sum(d => d.AnnualKwh) / 12m;

        var plugCovered = devices
            .Where(d => input.SmartPlug is { SmartPlugCount: > 0 } && input.SmartPlug.DeviceTypes.Contains(d.Device.DeviceType))
            .ToList();
        var plugMonthly = plugCovered.Sum(d => d.AnnualKwh) / 12m * SmartPlugStandbyElimination;

        var automationTypes = (input.LightingAutomation?.AutomationTypes ?? [])
            .Where(AutomationSavings.ContainsKey).Distinct().ToList();
        var automationShare = Math.Min(MaxAutomationShare,
            automationTypes.Sum(t => (AutomationSavings[t].Min + AutomationSavings[t].Max) / 2m));
        var lightingMonthly = input.LightingAutomation?.MonthlyLightingKwh ?? 0m;
        var automationMonthly = lightingMonthly * automationShare;

        // 2. The household's monthly consumption: from the bill, or at least what is modelled here
        var modelled = standbyMonthly + lightingMonthly;
        var billHigh = input.HouseholdMonthlyKwhHigh ?? 0m;
        var billLow = input.HouseholdMonthlyKwhLow ?? 0m;
        MonthlyConsumption before;
        if (billHigh + billLow >= modelled && billHigh + billLow > 0)
            before = dual ? new(billHigh, billLow) : new(billHigh + billLow, 0m);
        else
            before = dual ? new(modelled * DefaultDayShare, modelled * (1 - DefaultDayShare)) : new(modelled, 0m);

        MonthlyConsumption Minus(decimal kwh)
        {
            var dayShare = before.TotalKwh > 0 ? before.HighTariffKwh / before.TotalKwh : 1m;
            return new(Math.Max(0m, before.HighTariffKwh - kwh * dayShare), Math.Max(0m, before.LowTariffKwh - kwh * (1 - dayShare)));
        }

        var savedMonthly = plugMonthly + automationMonthly;
        var after = Minus(savedMonthly);
        var billBefore = EpsBillCalculator.MonthlyBill(tariff, before, options);
        var billAfter = EpsBillCalculator.MonthlyBill(tariff, after, options);
        var electricitySavings = Math.Max(0m, (billBefore - billAfter) * 12m);

        decimal totalInvestment = 0m;
        var points = 0;
        var insights = new List<ScoreInsightDto>();

        if (input.HasLedLighting)
        {
            points += LedPoints;
            insights.Add(new() { Code = "LED_DONE" });
        }

        // 3. Standby: what it adds to the bill today
        if (devices.Count > 0)
        {
            var standbyCost = Math.Max(0m, (billBefore - EpsBillCalculator.MonthlyBill(tariff, Minus(standbyMonthly), options)) * 12m);
            var totalKwh = devices.Sum(d => d.AnnualKwh);
            result.StandbyResult = new StandbyResultDto
            {
                DeviceResults = devices.Select(d => new StandbyDeviceResultDto
                {
                    DeviceType = d.Device.DeviceType,
                    CustomName = d.Device.CustomName,
                    Quantity = d.Device.Quantity,
                    StandbyWatts = d.Watts,
                    TotalAnnualKwh = R(d.AnnualKwh),
                    TotalAnnualCostRsd = R(totalKwh > 0 ? standbyCost * d.AnnualKwh / totalKwh : 0m)
                }).ToList(),
                TotalAnnualKwh = R(totalKwh),
                TotalAnnualCostRsd = R(standbyCost)
            };
            if (standbyCost > HighStandbyCostRsd)
                insights.Add(new() { Code = "HIGH_STANDBY_COST", Value = R(standbyCost) });
        }

        // 4. Smart plugs and automations share the electricity saving by their kWh
        decimal Share(decimal kwh) => savedMonthly > 0 ? electricitySavings * kwh / savedMonthly : 0m;

        if (input.SmartPlug is { SmartPlugCount: > 0 })
        {
            var investment = input.SmartPlug.SmartPlugPriceRsd * input.SmartPlug.SmartPlugCount;
            var savings = Share(plugMonthly);
            result.SmartPlugResult = new SmartPlugResultDto
            {
                EliminatedAnnualKwh = R(plugMonthly * 12m),
                AnnualSavingsRsd = R(savings),
                InvestmentRsd = R(investment),
                PaybackMonths = SavingsMath.PaybackMonths(investment, savings)
            };
            totalInvestment += investment;

            var deviceTypes = devices.Select(d => d.Device.DeviceType).Distinct().Count();
            var coveredTypes = plugCovered.Select(d => d.Device.DeviceType).Distinct().Count();
            points += deviceTypes > 0 ? PlugPoints * coveredTypes / deviceTypes : 0;
        }

        if (automationTypes.Count > 0)
        {
            var equipment = input.LightingAutomation!.EquipmentCostRsd;
            var savings = Share(automationMonthly);
            result.LightingAutomationResult = new LightingAutomationResultDto
            {
                Breakdowns = automationTypes.Select(t => new AutomationBreakdownDto
                {
                    AutomationType = t,
                    SavingsPercent = R((AutomationSavings[t].Min + AutomationSavings[t].Max) / 2m * 100m)
                }).ToList(),
                AnnualSavingsKwh = R(automationMonthly * 12m),
                TotalAnnualSavingsRsd = R(savings),
                TotalSavingsPercent = R(automationShare * 100m),
                InvestmentRsd = R(equipment),
                PaybackMonths = SavingsMath.PaybackMonths(equipment, savings)
            };
            totalInvestment += equipment;
            points += Math.Min(AutomationPoints, automationTypes.Count * 4);
        }

        // 5. Thermostat: a share of the heating bill
        decimal thermostatSavings = 0m;
        if (input.Thermostat != null)
        {
            var t = input.Thermostat;
            var alreadySmart = t.CurrentThermostatType == "Smart";
            var factor = alreadySmart ? 0m
                : ThermostatSavingFactor.GetValueOrDefault($"{t.CurrentThermostatType}-{t.HeatingType}", 0.15m);
            var investment = alreadySmart ? 0m : t.SmartThermostatPriceRsd * t.ZoneCount;
            thermostatSavings = t.MonthlyHeatingCostRsd * 12m * factor;

            result.ThermostatResult = new ThermostatResultDto
            {
                AnnualSavingsRsd = R(thermostatSavings),
                SavingsPercent = R(factor * 100m),
                InvestmentRsd = R(investment),
                PaybackMonths = SavingsMath.PaybackMonths(investment, thermostatSavings)
            };
            totalInvestment += investment;
            points += t.CurrentThermostatType switch { "Mechanical" => 5, "Digital" => 15, "Smart" => ThermostatPoints, _ => 0 };
            if (thermostatSavings > 0)
                insights.Add(new() { Code = "THERMOSTAT_UPGRADE", Value = R(thermostatSavings) });
        }

        // 6. Totals, score and projection
        var score = (int)Math.Round(100m * points / MaxPoints);
        if (score < 40) insights.Add(new() { Code = "START_WITH_SMART_PLUGS" });

        var totalSavings = electricitySavings + thermostatSavings;
        var savedKwhYear = savedMonthly * 12m;
        var heatingYear = (input.Thermostat?.MonthlyHeatingCostRsd ?? 0m) * 12m;

        result.SmartHomeScore = score;
        result.ScoreGrade = score switch { >= 90 => "A", >= 75 => "B", >= 60 => "C", >= 40 => "D", _ => "F" };
        result.ScoreInsights = insights;
        result.TotalAnnualSavingsRsd = R(totalSavings);
        result.TotalAnnualSavingsKwh = R(savedKwhYear);
        result.TotalInvestmentRsd = R(totalInvestment);
        result.PaybackMonths = SavingsMath.PaybackMonths(totalInvestment, totalSavings);
        result.Co2ReductionKgPerYear = R(savedKwhYear * co2FactorKgPerKwh);
        result.Bill = new BillComparisonDto
        {
            MonthlyKwhBefore = R(before.TotalKwh),
            MonthlyKwhAfter = R(after.TotalKwh),
            MonthlyBillBeforeRsd = R(billBefore),
            MonthlyBillAfterRsd = R(billAfter),
            ZoneBefore = input.ConsumptionZone ?? EpsBillCalculator.ZoneOf(tariff, before.TotalKwh),
            ZoneAfter = input.ConsumptionZone ?? EpsBillCalculator.ZoneOf(tariff, after.TotalKwh)
        };
        result.TenYearProjection = SavingsMath.TenYearProjection(totalSavings, totalInvestment, billBefore * 12m + heatingYear);
        return result;
    }

    private static decimal R(decimal v) => SavingsMath.Round(v);
}
