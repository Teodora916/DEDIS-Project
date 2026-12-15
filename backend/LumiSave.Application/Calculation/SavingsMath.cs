using LumiSave.Application.DTOs.Calculator;

namespace LumiSave.Application.Calculation;

/// <summary>Payback and projection formulas shared by both calculators.</summary>
public static class SavingsMath
{
    /// <summary>Returned when an investment never pays back.</summary>
    public const int NoPayback = 999;

    public static int PaybackMonths(decimal investment, decimal annualSavings)
        => annualSavings > 0 ? (int)Math.Ceiling(investment / (annualSavings / 12m)) : NoPayback;

    /// <summary>Cumulative cost with and without the upgrade over ten years; the investment is paid in year 0.</summary>
    public static List<YearlyProjectionDto> TenYearProjection(decimal annualSavings, decimal investment, decimal annualCostWithout)
    {
        var rows = new List<YearlyProjectionDto>();
        for (var year = 1; year <= 10; year++)
        {
            rows.Add(new YearlyProjectionDto
            {
                Year = year,
                CumulativeSavingsRsd = Round(annualSavings * year - investment),
                CumulativeCostWithout = Round(annualCostWithout * year),
                CumulativeCostWith = Round(investment + (annualCostWithout - annualSavings) * year)
            });
        }
        return rows;
    }

    public static decimal Round(decimal value) => Math.Round(value, 2);
}
