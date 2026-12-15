using LumiSave.Application.DTOs.Calculator;

namespace LumiSave.Application.Calculation;

/// <summary>
/// LED savings (FR-01). Pure calculation: no database, no product matching. The saving in RSD is
/// the difference between two simulated EPS bills, so it depends on the zone the household reaches.
/// </summary>
public static class LedSavingsCalculator
{
    public const int NoPayback = 999;

    public static readonly string[] BulbTypes = ["Incandescent", "CFL", "Halogen", "T8Fluorescent", "MR16", "PAR"];

    // Old wattage → equivalent LED wattage, per bulb type (CALCULATION_RULES.md)
    private static readonly Dictionary<string, (int OldW, int LedW)[]> LedEquivalents = new()
    {
        ["Incandescent"]  = [(25, 3), (40, 5), (60, 8), (75, 11), (100, 14), (150, 20)],
        ["CFL"]           = [(9, 6), (11, 7), (13, 8), (15, 9), (18, 11), (23, 14)],
        ["Halogen"]       = [(20, 3), (35, 5), (50, 7), (75, 10), (100, 14)],
        ["T8Fluorescent"] = [(18, 9), (36, 18), (58, 28)],
        ["MR16"]          = [(20, 3), (35, 5), (50, 7)],
        ["PAR"]           = [(50, 8), (75, 12), (100, 15)],
    };

    // Default price of one LED replacement in RSD, when the user does not enter one
    private static readonly Dictionary<string, decimal> DefaultLedPrices = new()
    {
        ["Incandescent"]  = 690m,
        ["CFL"]           = 790m,
        ["Halogen"]       = 590m,
        ["T8Fluorescent"] = 1290m,
        ["MR16"]          = 590m,
        ["PAR"]           = 890m,
    };

    private const decimal FallbackLedPrice = 790m;
    private const decimal FallbackLedShare = 0.15m; // an LED uses about 15 % of the old bulb's power

    /// <summary>LED wattage that replaces a bulb: the closest listed wattage of the same type, else 15 %.</summary>
    public static int LedEquivalent(string bulbType, int wattageOld)
    {
        if (!LedEquivalents.TryGetValue(bulbType, out var table))
            return Math.Max(1, (int)Math.Round(wattageOld * FallbackLedShare));

        var closest = table.OrderBy(m => Math.Abs(m.OldW - wattageOld)).First();
        if (closest.OldW == wattageOld) return closest.LedW;

        // Scale the closest entry so 65 W does not get the same LED as 60 W
        return Math.Max(1, (int)Math.Round((decimal)closest.LedW * wattageOld / closest.OldW));
    }

    public static decimal DefaultLedPrice(string bulbType)
        => DefaultLedPrices.TryGetValue(bulbType, out var p) ? p : FallbackLedPrice;

    public static LedCalculatorResultDto Calculate(LedCalculatorInputDto input, EpsTariff tariff, decimal co2FactorKgPerKwh)
    {
        var dual = input.TariffType == TariffTypes.Dual;
        var groups = new List<LightingGroupResultDto>();

        decimal oldHigh = 0, oldLow = 0, ledHigh = 0, ledLow = 0; // annual kWh

        foreach (var g in input.LightingGroups)
        {
            var ledW = LedEquivalent(g.BulbType, g.WattageOld);
            var hoursHigh = dual ? g.DailyUsageHoursHighTariff : g.DailyUsageHours;
            var hoursLow = dual ? g.DailyUsageHoursLowTariff : 0m;

            var gOldHigh = AnnualKwh(g.WattageOld, g.BulbCount, hoursHigh);
            var gOldLow = AnnualKwh(g.WattageOld, g.BulbCount, hoursLow);
            var gLedHigh = AnnualKwh(ledW, g.BulbCount, hoursHigh);
            var gLedLow = AnnualKwh(ledW, g.BulbCount, hoursLow);

            oldHigh += gOldHigh; oldLow += gOldLow; ledHigh += gLedHigh; ledLow += gLedLow;

            var investment = (g.LedPricePerBulb ?? DefaultLedPrice(g.BulbType)) * g.BulbCount;
            groups.Add(new LightingGroupResultDto
            {
                RoomName = g.RoomName,
                BulbType = g.BulbType,
                WattageOld = g.WattageOld,
                WattageLed = ledW,
                BulbCount = g.BulbCount,
                DailyUsageHours = hoursHigh + hoursLow,
                CurrentAnnualKwh = gOldHigh + gOldLow,
                LedAnnualKwh = gLedHigh + gLedLow,
                AnnualSavingsKwh = gOldHigh + gOldLow - gLedHigh - gLedLow,
                InvestmentRsd = investment,
                WattageSavingPercent = g.WattageOld > 0 ? (g.WattageOld - ledW) * 100m / g.WattageOld : 0m
            });
        }

        // The rest of the household's consumption stays the same before and after the upgrade
        // (the lighting itself is part of the bill, so it is subtracted from the household's kWh)
        var billHigh = input.HouseholdMonthlyKwhHigh ?? 0m;
        var billLow = input.HouseholdMonthlyKwhLow ?? 0m;
        decimal otherHigh, otherLow;
        if (dual)
        {
            otherHigh = Math.Max(0m, billHigh - oldHigh / 12m);
            otherLow = Math.Max(0m, billLow - oldLow / 12m);
        }
        else
        {
            otherHigh = Math.Max(0m, billHigh + billLow - oldHigh / 12m);
            otherLow = 0m;
        }

        var before = new MonthlyConsumption(otherHigh + oldHigh / 12m, otherLow + oldLow / 12m);
        var after = new MonthlyConsumption(otherHigh + ledHigh / 12m, otherLow + ledLow / 12m);
        var options = new BillingOptions(input.TariffType, input.ApprovedPowerKw, input.CustomPricePerKwh, input.ConsumptionZone);

        var billBefore = EpsBillCalculator.MonthlyBill(tariff, before, options);
        var billAfter = EpsBillCalculator.MonthlyBill(tariff, after, options);
        var annualSavingsRsd = Math.Max(0m, (billBefore - billAfter) * 12m);

        var totalOldKwh = oldHigh + oldLow;
        var totalLedKwh = ledHigh + ledLow;
        var savingsKwh = totalOldKwh - totalLedKwh;
        var investmentTotal = groups.Sum(g => g.InvestmentRsd);

        // Share the RSD saving among the groups by their kWh saving
        foreach (var g in groups)
        {
            g.AnnualSavingsRsd = savingsKwh > 0 ? annualSavingsRsd * g.AnnualSavingsKwh / savingsKwh : 0m;
            g.PaybackMonths = PaybackMonths(g.InvestmentRsd, g.AnnualSavingsRsd);
            Round(g);
        }

        return new LedCalculatorResultDto
        {
            GroupResults = groups,
            TotalCurrentAnnualKwh = R(totalOldKwh),
            TotalLedAnnualKwh = R(totalLedKwh),
            TotalAnnualSavingsKwh = R(savingsKwh),
            TotalAnnualSavingsRsd = R(annualSavingsRsd),
            TotalMonthlySavingsRsd = R(annualSavingsRsd / 12m),
            TotalInvestmentRsd = R(investmentTotal),
            PaybackMonths = PaybackMonths(investmentTotal, annualSavingsRsd),
            Co2ReductionKgPerYear = R(savingsKwh * co2FactorKgPerKwh),
            SavingsEfficiencyPercent = totalOldKwh > 0 ? R(savingsKwh / totalOldKwh * 100m) : 0m,
            Bill = new BillComparisonDto
            {
                MonthlyKwhBefore = R(before.TotalKwh),
                MonthlyKwhAfter = R(after.TotalKwh),
                MonthlyBillBeforeRsd = R(billBefore),
                MonthlyBillAfterRsd = R(billAfter),
                ZoneBefore = ZoneLabel(tariff, before, input.ConsumptionZone),
                ZoneAfter = ZoneLabel(tariff, after, input.ConsumptionZone)
            },
            TenYearProjection = TenYearProjection(annualSavingsRsd, investmentTotal, billBefore * 12m)
        };
    }

    public static int PaybackMonths(decimal investment, decimal annualSavings)
        => annualSavings > 0 ? (int)Math.Ceiling(investment / (annualSavings / 12m)) : NoPayback;

    /// <summary>Cumulative cost with and without the upgrade over ten years; the investment is paid in year 0.</summary>
    public static List<YearlyProjectionDto> TenYearProjection(decimal annualSavings, decimal investment, decimal annualCostWithout)
    {
        var rows = new List<YearlyProjectionDto>();
        for (var year = 1; year <= 10; year++)
        {
            var without = annualCostWithout * year;
            var with = investment + (annualCostWithout - annualSavings) * year;
            rows.Add(new YearlyProjectionDto
            {
                Year = year,
                CumulativeSavingsRsd = R(annualSavings * year - investment),
                CumulativeCostWithout = R(without),
                CumulativeCostWith = R(with)
            });
        }
        return rows;
    }

    private static decimal AnnualKwh(int watts, int count, decimal hoursPerDay)
        => watts * count * hoursPerDay * 365m / 1000m;

    private static string ZoneLabel(EpsTariff tariff, MonthlyConsumption c, string? forcedZone)
        => string.IsNullOrEmpty(forcedZone) ? EpsBillCalculator.ZoneOf(tariff, c.TotalKwh) : forcedZone;

    private static decimal R(decimal v) => Math.Round(v, 2);

    private static void Round(LightingGroupResultDto g)
    {
        g.CurrentAnnualKwh = R(g.CurrentAnnualKwh);
        g.LedAnnualKwh = R(g.LedAnnualKwh);
        g.AnnualSavingsKwh = R(g.AnnualSavingsKwh);
        g.AnnualSavingsRsd = R(g.AnnualSavingsRsd);
        g.InvestmentRsd = R(g.InvestmentRsd);
        g.WattageSavingPercent = R(g.WattageSavingPercent);
    }
}
