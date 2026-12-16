using System.Text.Json;
using LumiSave.Application.Calculation;
using LumiSave.Application.DTOs.Calculator;
using LumiSave.Application.DTOs.Products;
using LumiSave.Application.Mappings;
using LumiSave.Domain.Entities;
using LumiSave.Domain.Exceptions;
using LumiSave.Domain.Interfaces;

namespace LumiSave.Application.Services;

public interface ILedCalculatorService
{
    /// <summary>Calculates without storing anything (guests and customers, FR-01, FR-03).</summary>
    Task<LedCalculatorResultDto> CalculateAsync(LedCalculatorInputDto input, CancellationToken ct = default);

    /// <summary>Calculates and saves input, result and recommendations for the user (FR-06).</summary>
    Task<LedCalculatorResultDto> CalculateAndSaveAsync(LedCalculatorInputDto input, Guid userId, CancellationToken ct = default);

    Task<IReadOnlyList<CalculatorSessionSummaryDto>> GetUserSessionsAsync(Guid userId, CancellationToken ct = default);

    /// <summary>The saved input and the result exactly as it was calculated, with up-to-date product data.</summary>
    Task<SavedCalculationDto<LedCalculatorInputDto, LedCalculatorResultDto>> GetSessionAsync(Guid sessionId, Guid userId, CancellationToken ct = default);

    Task DeleteSessionAsync(Guid sessionId, Guid userId, CancellationToken ct = default);
}

public class LedCalculatorService : ILedCalculatorService
{
    public const string ReasonLedReplacement = "LED_REPLACEMENT";
    private const int MaxRecommendations = 6;

    internal static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private readonly ILedCalculatorSessionRepository _sessions;
    private readonly IProductRepository _products;
    private readonly ISystemSettingService _settings;

    public LedCalculatorService(
        ILedCalculatorSessionRepository sessions,
        IProductRepository products,
        ISystemSettingService settings)
    {
        _sessions = sessions;
        _products = products;
        _settings = settings;
    }

    public async Task<LedCalculatorResultDto> CalculateAsync(LedCalculatorInputDto input, CancellationToken ct = default)
    {
        var (result, _) = await CalculateWithRecommendationsAsync(input, ct);
        return result;
    }

    public async Task<LedCalculatorResultDto> CalculateAndSaveAsync(
        LedCalculatorInputDto input, Guid userId, CancellationToken ct = default)
    {
        var (result, recommendations) = await CalculateWithRecommendationsAsync(input, ct);

        var session = new LedCalculatorSession
        {
            UserId = userId,
            InputJson = JsonSerializer.Serialize(input, Json),
            ResultJson = JsonSerializer.Serialize(result, Json),
            TotalAnnualSavingsRsd = result.TotalAnnualSavingsRsd,
            TotalAnnualSavingsKwh = result.TotalAnnualSavingsKwh,
            TotalInvestmentRsd = result.TotalInvestmentRsd,
            PaybackMonths = result.PaybackMonths,
            Co2ReductionKg = result.Co2ReductionKgPerYear,
            RecommendedProducts = recommendations
        };
        await _sessions.AddAsync(session, ct);

        result.SessionId = session.Id;
        result.SavedAt = session.CreatedAt;
        return result;
    }

    public async Task<IReadOnlyList<CalculatorSessionSummaryDto>> GetUserSessionsAsync(
        Guid userId, CancellationToken ct = default)
        => (await _sessions.GetByUserIdAsync(userId, ct)).Select(s => new CalculatorSessionSummaryDto
        {
            Id = s.Id,
            Type = "Led",
            CreatedAt = s.CreatedAt,
            TotalAnnualSavingsRsd = s.TotalAnnualSavingsRsd,
            TotalInvestmentRsd = s.TotalInvestmentRsd,
            PaybackMonths = s.PaybackMonths,
            Co2ReductionKg = s.Co2ReductionKg
        }).ToList();

    public async Task<SavedCalculationDto<LedCalculatorInputDto, LedCalculatorResultDto>> GetSessionAsync(Guid sessionId, Guid userId, CancellationToken ct = default)
    {
        var session = await _sessions.GetWithRecommendationsAsync(sessionId, ct);
        // Another user's session is reported as missing, so ids cannot be probed
        if (session == null || session.UserId != userId)
            throw new NotFoundException("Calculation", sessionId);

        var input = JsonSerializer.Deserialize<LedCalculatorInputDto>(session.InputJson, Json)
            ?? throw new NotFoundException("Calculation", sessionId);
        var result = JsonSerializer.Deserialize<LedCalculatorResultDto>(session.ResultJson, Json)
            ?? throw new NotFoundException("Calculation", sessionId);

        result.SessionId = session.Id;
        result.SavedAt = session.CreatedAt;
        // Prices and stock change: show the recommended products as they are today
        result.RecommendedProducts = session.RecommendedProducts
            .OrderBy(r => r.SortOrder)
            .Where(r => r.Product is { IsActive: true })
            .Select(r => r.Product.ToListDto())
            .ToList();
        return new SavedCalculationDto<LedCalculatorInputDto, LedCalculatorResultDto> { Input = input, Result = result };
    }

    public async Task DeleteSessionAsync(Guid sessionId, Guid userId, CancellationToken ct = default)
    {
        var session = await _sessions.GetByIdAsync(sessionId, ct);
        if (session == null || session.UserId != userId)
            throw new NotFoundException("Calculation", sessionId);
        await _sessions.DeleteAsync(sessionId, ct);
    }

    private async Task<(LedCalculatorResultDto Result, List<RecommendedProduct> Recommendations)>
        CalculateWithRecommendationsAsync(LedCalculatorInputDto input, CancellationToken ct)
    {
        var tariff = await _settings.GetEpsTariffAsync(ct);
        var co2 = await _settings.GetDecimalAsync(SettingKeys.Co2FactorKgPerKwh, SettingKeys.DefaultCo2FactorKgPerKwh, ct);
        var result = LedSavingsCalculator.Calculate(input, tariff, co2);

        // Product matching (FR-03): LED replacements for each bulb group, biggest saving first
        var products = new List<ProductListDto>();
        var recommendations = new List<RecommendedProduct>();
        foreach (var group in result.GroupResults.OrderByDescending(g => g.AnnualSavingsKwh))
        {
            if (products.Count >= MaxRecommendations) break;
            foreach (var p in await _products.GetLedReplacementsAsync(group.BulbType, group.WattageOld, 2, ct))
            {
                if (products.Count >= MaxRecommendations || products.Any(x => x.Id == p.Id)) continue;
                products.Add(p.ToListDto());
                recommendations.Add(new RecommendedProduct
                {
                    ProductId = p.Id,
                    ReasonCode = ReasonLedReplacement,
                    ReasonDescription = $"Replaces {group.BulbCount} x {group.WattageOld} W {group.BulbType}"
                        + (string.IsNullOrWhiteSpace(group.RoomName) ? "" : $" ({group.RoomName})"),
                    SortOrder = recommendations.Count
                });
            }
        }

        result.RecommendedProducts = products;
        return (result, recommendations);
    }
}
