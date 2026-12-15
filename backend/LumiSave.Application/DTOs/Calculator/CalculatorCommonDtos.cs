namespace LumiSave.Application.DTOs.Calculator;

/// <summary>Cumulative money flows for one year of the ten-year projection.</summary>
public class YearlyProjectionDto
{
    public int Year { get; set; }
    public decimal CumulativeSavingsRsd { get; set; }
    public decimal CumulativeCostWithout { get; set; }
    public decimal CumulativeCostWith { get; set; }
}

/// <summary>Simulated monthly EPS bill before and after the upgrade.</summary>
public class BillComparisonDto
{
    public decimal MonthlyKwhBefore { get; set; }
    public decimal MonthlyKwhAfter { get; set; }
    public decimal MonthlyBillBeforeRsd { get; set; }
    public decimal MonthlyBillAfterRsd { get; set; }
    public string ZoneBefore { get; set; } = string.Empty;
    public string ZoneAfter { get; set; } = string.Empty;
}

/// <summary>One saved calculation in the user's list (FR-06).</summary>
public class CalculatorSessionSummaryDto
{
    public Guid Id { get; set; }
    public string Type { get; set; } = string.Empty; // Led, SmartHome
    public DateTime CreatedAt { get; set; }
    public decimal TotalAnnualSavingsRsd { get; set; }
    public decimal TotalInvestmentRsd { get; set; }
    public int PaybackMonths { get; set; }
    public decimal Co2ReductionKg { get; set; }
    public int? SmartHomeScore { get; set; }
}
