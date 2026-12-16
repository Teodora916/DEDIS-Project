using System.Text.Json;
using LumiSave.Application.Calculation;
using LumiSave.Application.DTOs.Calculator;
using LumiSave.Application.DTOs.Products;
using LumiSave.Application.Mappings;
using LumiSave.Domain.Entities;
using LumiSave.Domain.Exceptions;
using LumiSave.Domain.Interfaces;

namespace LumiSave.Application.Services;

public interface ISmartHomeCalculatorService
{
    Task<SmartHomeCalculatorResultDto> CalculateAsync(SmartHomeCalculatorInputDto input, CancellationToken ct = default);
    Task<SmartHomeCalculatorResultDto> CalculateAndSaveAsync(SmartHomeCalculatorInputDto input, Guid userId, CancellationToken ct = default);
    Task<IReadOnlyList<CalculatorSessionSummaryDto>> GetUserSessionsAsync(Guid userId, CancellationToken ct = default);
    Task<SavedCalculationDto<SmartHomeCalculatorInputDto, SmartHomeCalculatorResultDto>> GetSessionAsync(Guid sessionId, Guid userId, CancellationToken ct = default);
    Task DeleteSessionAsync(Guid sessionId, Guid userId, CancellationToken ct = default);
}

public class SmartHomeCalculatorService : ISmartHomeCalculatorService
{
    private const int MaxRecommendations = 8;

    private readonly ISmartHomeCalculatorSessionRepository _sessions;
    private readonly IProductRepository _products;
    private readonly ISystemSettingService _settings;

    public SmartHomeCalculatorService(
        ISmartHomeCalculatorSessionRepository sessions,
        IProductRepository products,
        ISystemSettingService settings)
    {
        _sessions = sessions;
        _products = products;
        _settings = settings;
    }

    public async Task<SmartHomeCalculatorResultDto> CalculateAsync(SmartHomeCalculatorInputDto input, CancellationToken ct = default)
        => (await CalculateWithRecommendationsAsync(input, ct)).Result;

    public async Task<SmartHomeCalculatorResultDto> CalculateAndSaveAsync(
        SmartHomeCalculatorInputDto input, Guid userId, CancellationToken ct = default)
    {
        var (result, recommendations) = await CalculateWithRecommendationsAsync(input, ct);

        var session = new SmartHomeCalculatorSession
        {
            UserId = userId,
            InputJson = JsonSerializer.Serialize(input, LedCalculatorService.Json),
            ResultJson = JsonSerializer.Serialize(result, LedCalculatorService.Json),
            SmartHomeScore = result.SmartHomeScore,
            TotalAnnualSavingsRsd = result.TotalAnnualSavingsRsd,
            TotalAnnualSavingsKwh = result.TotalAnnualSavingsKwh,
            TotalInvestmentRsd = result.TotalInvestmentRsd,
            PaybackMonths = result.PaybackMonths,
            Co2ReductionKg = result.Co2ReductionKgPerYear,
            StandbyCostRsd = result.StandbyResult?.TotalAnnualCostRsd ?? 0m,
            SmartPlugSavingsRsd = result.SmartPlugResult?.AnnualSavingsRsd ?? 0m,
            ThermostatSavingsRsd = result.ThermostatResult?.AnnualSavingsRsd ?? 0m,
            LightingAutomationSavingsRsd = result.LightingAutomationResult?.TotalAnnualSavingsRsd ?? 0m,
            RecommendedProducts = recommendations
        };
        await _sessions.AddAsync(session, ct);

        result.SessionId = session.Id;
        result.SavedAt = session.CreatedAt;
        return result;
    }

    public async Task<IReadOnlyList<CalculatorSessionSummaryDto>> GetUserSessionsAsync(Guid userId, CancellationToken ct = default)
        => (await _sessions.GetByUserIdAsync(userId, ct)).Select(s => new CalculatorSessionSummaryDto
        {
            Id = s.Id,
            Type = "SmartHome",
            CreatedAt = s.CreatedAt,
            TotalAnnualSavingsRsd = s.TotalAnnualSavingsRsd,
            TotalInvestmentRsd = s.TotalInvestmentRsd,
            PaybackMonths = s.PaybackMonths,
            Co2ReductionKg = s.Co2ReductionKg,
            SmartHomeScore = s.SmartHomeScore
        }).ToList();

    public async Task<SavedCalculationDto<SmartHomeCalculatorInputDto, SmartHomeCalculatorResultDto>> GetSessionAsync(Guid sessionId, Guid userId, CancellationToken ct = default)
    {
        var session = await _sessions.GetWithRecommendationsAsync(sessionId, ct);
        if (session == null || session.UserId != userId)
            throw new NotFoundException("Calculation", sessionId);

        var input = JsonSerializer.Deserialize<SmartHomeCalculatorInputDto>(session.InputJson, LedCalculatorService.Json)
            ?? throw new NotFoundException("Calculation", sessionId);
        var result = JsonSerializer.Deserialize<SmartHomeCalculatorResultDto>(session.ResultJson, LedCalculatorService.Json)
            ?? throw new NotFoundException("Calculation", sessionId);

        result.SessionId = session.Id;
        result.SavedAt = session.CreatedAt;
        result.RecommendedProducts = session.RecommendedProducts
            .OrderBy(r => r.SortOrder)
            .Where(r => r.Product is { IsActive: true })
            .Select(r => r.Product.ToListDto())
            .ToList();
        return new SavedCalculationDto<SmartHomeCalculatorInputDto, SmartHomeCalculatorResultDto> { Input = input, Result = result };
    }

    public async Task DeleteSessionAsync(Guid sessionId, Guid userId, CancellationToken ct = default)
    {
        var session = await _sessions.GetByIdAsync(sessionId, ct);
        if (session == null || session.UserId != userId)
            throw new NotFoundException("Calculation", sessionId);
        await _sessions.DeleteAsync(sessionId, ct);
    }

    private async Task<(SmartHomeCalculatorResultDto Result, List<RecommendedProduct> Recommendations)>
        CalculateWithRecommendationsAsync(SmartHomeCalculatorInputDto input, CancellationToken ct)
    {
        var tariff = await _settings.GetEpsTariffAsync(ct);
        var co2 = await _settings.GetDecimalAsync(SettingKeys.Co2FactorKgPerKwh, SettingKeys.DefaultCo2FactorKgPerKwh, ct);
        var result = SmartHomeSavingsCalculator.Calculate(input, tariff, co2);

        // Product matching (FR-03): which smart-home category serves which part of the result
        var wanted = new List<(string Category, int Take, string Reason)>();
        if (result.SmartPlugResult != null)
        {
            wanted.Add(("SmartPlug", 2, "SMART_PLUG"));
            if (input.SmartPlug!.SmartPlugCount > 3) wanted.Add(("Hub", 1, "HUB"));
        }
        if (result.ThermostatResult is { InvestmentRsd: > 0 }) wanted.Add(("Thermostat", 1, "THERMOSTAT"));
        if (input.LightingAutomation?.AutomationTypes.Contains("MotionSensor") == true) wanted.Add(("Sensor", 2, "MOTION_SENSOR"));
        if (result.SmartHomeScore < 40) wanted.Add(("SmartPlug", 2, "STARTER"));

        var products = new List<ProductListDto>();
        var recommendations = new List<RecommendedProduct>();
        foreach (var (category, take, reason) in wanted)
        {
            foreach (var p in await _products.GetSmartDevicesByCategoryAsync(category, take, ct))
            {
                if (products.Count >= MaxRecommendations || products.Any(x => x.Id == p.Id)) continue;
                products.Add(p.ToListDto());
                recommendations.Add(new RecommendedProduct
                {
                    ProductId = p.Id,
                    ReasonCode = reason,
                    SortOrder = recommendations.Count
                });
            }
        }

        result.RecommendedProducts = products;
        return (result, recommendations);
    }
}
