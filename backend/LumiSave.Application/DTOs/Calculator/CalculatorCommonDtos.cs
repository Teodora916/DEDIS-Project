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

/// <summary>
/// A saved calculation reopened from the account page (FR-06): the stored input, so the form can be
/// filled in again, and the stored result, so old calculations do not change when tariffs do.
/// </summary>
public class SavedCalculationDto<TInput, TResult>
{
    public TInput Input { get; set; } = default!;
    public TResult Result { get; set; } = default!;
}

/// <summary>The EPS price list and CO2 factor in force, shown next to the calculators.</summary>
public class TariffInfoDto
{
    public decimal GreenZoneLimitKwh { get; set; }
    public decimal BlueZoneLimitKwh { get; set; }
    public ZoneRatesDto Green { get; set; } = new();
    public ZoneRatesDto Blue { get; set; } = new();
    public ZoneRatesDto Red { get; set; } = new();
    public decimal FixedChargePerKw { get; set; }
    public decimal MeteringPointFeeRsd { get; set; }
    public decimal Co2FactorKgPerKwh { get; set; }
}

public class ZoneRatesDto
{
    public decimal HighRate { get; set; }
    public decimal LowRate { get; set; }
    public decimal SingleRate { get; set; }
}
