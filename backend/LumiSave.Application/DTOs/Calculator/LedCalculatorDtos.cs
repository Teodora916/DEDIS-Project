using LumiSave.Application.DTOs.Products;

namespace LumiSave.Application.DTOs.Calculator;

public class LedCalculatorInputDto
{
    public List<LightingGroupInputDto> LightingGroups { get; set; } = [];

    /// <summary>Dual (day/night), Single or Custom.</summary>
    public string TariffType { get; set; } = "Dual";
    public decimal? CustomPricePerKwh { get; set; }
    public decimal ApprovedPowerKw { get; set; } = 6.9m;

    /// <summary>Optional: price all consumption at one zone (Green, Blue, Red) instead of filling the zones.</summary>
    public string? ConsumptionZone { get; set; }

    /// <summary>
    /// Optional: the household's monthly consumption from its EPS bill (higher-rate kWh, or all kWh for a
    /// single tariff). With it the lighting saving is priced in the zone the whole household reaches.
    /// </summary>
    public decimal? HouseholdMonthlyKwhHigh { get; set; }

    /// <summary>Optional: the household's monthly lower-rate (night) kWh from its bill, dual tariff only.</summary>
    public decimal? HouseholdMonthlyKwhLow { get; set; }
}

public class LightingGroupInputDto
{
    public string RoomName { get; set; } = string.Empty;
    public string BulbType { get; set; } = string.Empty;
    public int WattageOld { get; set; }
    public int BulbCount { get; set; }

    /// <summary>Hours per day, single and custom tariff.</summary>
    public decimal DailyUsageHours { get; set; }

    /// <summary>Hours per day at the higher (day) rate, dual tariff.</summary>
    public decimal DailyUsageHoursHighTariff { get; set; }

    /// <summary>Hours per day at the lower (night) rate, dual tariff.</summary>
    public decimal DailyUsageHoursLowTariff { get; set; }

    /// <summary>Optional price of one LED replacement; a default per bulb type is used otherwise.</summary>
    public decimal? LedPricePerBulb { get; set; }
}

public class LedCalculatorResultDto
{
    public List<LightingGroupResultDto> GroupResults { get; set; } = [];
    public decimal TotalCurrentAnnualKwh { get; set; }
    public decimal TotalLedAnnualKwh { get; set; }
    public decimal TotalAnnualSavingsKwh { get; set; }
    public decimal TotalAnnualSavingsRsd { get; set; }
    public decimal TotalMonthlySavingsRsd { get; set; }
    public decimal TotalInvestmentRsd { get; set; }
    public int PaybackMonths { get; set; }
    public decimal Co2ReductionKgPerYear { get; set; }
    public decimal SavingsEfficiencyPercent { get; set; }
    public BillComparisonDto Bill { get; set; } = new();
    public List<YearlyProjectionDto> TenYearProjection { get; set; } = [];
    public List<ProductListDto> RecommendedProducts { get; set; } = [];
    public Guid? SessionId { get; set; }
    public DateTime? SavedAt { get; set; }
}

public class LightingGroupResultDto
{
    public string RoomName { get; set; } = string.Empty;
    public string BulbType { get; set; } = string.Empty;
    public int WattageOld { get; set; }
    public int WattageLed { get; set; }
    public int BulbCount { get; set; }
    public decimal DailyUsageHours { get; set; }
    public decimal CurrentAnnualKwh { get; set; }
    public decimal LedAnnualKwh { get; set; }
    public decimal AnnualSavingsKwh { get; set; }
    public decimal AnnualSavingsRsd { get; set; }
    public decimal InvestmentRsd { get; set; }
    public int PaybackMonths { get; set; }
    public decimal WattageSavingPercent { get; set; }
}
