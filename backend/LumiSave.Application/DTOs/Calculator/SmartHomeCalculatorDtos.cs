using LumiSave.Application.DTOs.Products;

namespace LumiSave.Application.DTOs.Calculator;

public class SmartHomeCalculatorInputDto
{
    // Billing: the same EPS model as the LED calculator
    public string TariffType { get; set; } = "Dual";
    public decimal? CustomPricePerKwh { get; set; }
    public decimal ApprovedPowerKw { get; set; } = 6.9m;
    public string? ConsumptionZone { get; set; }

    /// <summary>Optional: monthly higher-rate kWh from the EPS bill (all kWh for a single tariff).</summary>
    public decimal? HouseholdMonthlyKwhHigh { get; set; }

    /// <summary>Optional: monthly lower-rate (night) kWh from the EPS bill.</summary>
    public decimal? HouseholdMonthlyKwhLow { get; set; }

    /// <summary>The household has already switched to LED lighting (counts towards the score).</summary>
    public bool HasLedLighting { get; set; }

    public StandbyInputDto? Standby { get; set; }
    public SmartPlugInputDto? SmartPlug { get; set; }
    public ThermostatInputDto? Thermostat { get; set; }
    public LightingAutomationInputDto? LightingAutomation { get; set; }
}

public class StandbyInputDto
{
    public List<StandbyDeviceInputDto> Devices { get; set; } = [];
}

public class StandbyDeviceInputDto
{
    /// <summary>One of the standby profiles (Television, WifiRouter, ...) or Other with CustomStandbyWatts.</summary>
    public string DeviceType { get; set; } = string.Empty;
    public string? CustomName { get; set; }
    public int Quantity { get; set; } = 1;
    public decimal? CustomStandbyWatts { get; set; }
}

public class SmartPlugInputDto
{
    /// <summary>Device types from the standby list that will be switched off by smart plugs.</summary>
    public List<string> DeviceTypes { get; set; } = [];
    public int SmartPlugCount { get; set; }
    public decimal SmartPlugPriceRsd { get; set; } = 1800m;
}

public class ThermostatInputDto
{
    /// <summary>HeatPump, Gas, Electric or District.</summary>
    public string HeatingType { get; set; } = string.Empty;

    /// <summary>Mechanical, Digital or Smart.</summary>
    public string CurrentThermostatType { get; set; } = string.Empty;
    public decimal MonthlyHeatingCostRsd { get; set; }
    public int ZoneCount { get; set; } = 1;
    public decimal SmartThermostatPriceRsd { get; set; } = 15000m;
}

public class LightingAutomationInputDto
{
    /// <summary>Monthly electricity used for lighting, in kWh.</summary>
    public decimal MonthlyLightingKwh { get; set; }
    public List<string> AutomationTypes { get; set; } = [];
    public decimal EquipmentCostRsd { get; set; }
}

// ─── Results ───

public class SmartHomeCalculatorResultDto
{
    public int SmartHomeScore { get; set; }
    public string ScoreGrade { get; set; } = string.Empty;

    /// <summary>Codes the client translates (for example HIGH_STANDBY_COST with the amount).</summary>
    public List<ScoreInsightDto> ScoreInsights { get; set; } = [];

    public StandbyResultDto? StandbyResult { get; set; }
    public SmartPlugResultDto? SmartPlugResult { get; set; }
    public ThermostatResultDto? ThermostatResult { get; set; }
    public LightingAutomationResultDto? LightingAutomationResult { get; set; }

    public decimal TotalAnnualSavingsRsd { get; set; }
    public decimal TotalAnnualSavingsKwh { get; set; }
    public decimal TotalInvestmentRsd { get; set; }
    public int PaybackMonths { get; set; }
    public decimal Co2ReductionKgPerYear { get; set; }
    public BillComparisonDto Bill { get; set; } = new();
    public List<YearlyProjectionDto> TenYearProjection { get; set; } = [];
    public List<ProductListDto> RecommendedProducts { get; set; } = [];
    public Guid? SessionId { get; set; }
    public DateTime? SavedAt { get; set; }
}

public class ScoreInsightDto
{
    public string Code { get; set; } = string.Empty;
    public decimal? Value { get; set; }
}

public class StandbyResultDto
{
    public List<StandbyDeviceResultDto> DeviceResults { get; set; } = [];
    public decimal TotalAnnualKwh { get; set; }

    /// <summary>What standby consumption adds to the yearly EPS bill.</summary>
    public decimal TotalAnnualCostRsd { get; set; }
}

public class StandbyDeviceResultDto
{
    public string DeviceType { get; set; } = string.Empty;
    public string? CustomName { get; set; }
    public int Quantity { get; set; }
    public decimal StandbyWatts { get; set; }
    public decimal TotalAnnualKwh { get; set; }
    public decimal TotalAnnualCostRsd { get; set; }
}

public class SmartPlugResultDto
{
    public decimal EliminatedAnnualKwh { get; set; }
    public decimal AnnualSavingsRsd { get; set; }
    public decimal InvestmentRsd { get; set; }
    public int PaybackMonths { get; set; }
}

public class ThermostatResultDto
{
    public decimal AnnualSavingsRsd { get; set; }
    public decimal SavingsPercent { get; set; }
    public decimal InvestmentRsd { get; set; }
    public int PaybackMonths { get; set; }
}

public class LightingAutomationResultDto
{
    public List<AutomationBreakdownDto> Breakdowns { get; set; } = [];
    public decimal AnnualSavingsKwh { get; set; }
    public decimal TotalAnnualSavingsRsd { get; set; }
    public decimal TotalSavingsPercent { get; set; }
    public decimal InvestmentRsd { get; set; }
    public int PaybackMonths { get; set; }
}

public class AutomationBreakdownDto
{
    public string AutomationType { get; set; } = string.Empty;
    public decimal SavingsPercent { get; set; }
}
