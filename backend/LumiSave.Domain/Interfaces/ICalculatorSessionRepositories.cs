using LumiSave.Domain.Entities;

namespace LumiSave.Domain.Interfaces;

public interface ILedCalculatorSessionRepository : IRepository<LedCalculatorSession>
{
    Task<IReadOnlyList<LedCalculatorSession>> GetByUserIdAsync(Guid userId, CancellationToken ct = default);

    /// <summary>The session with its recommended products (and their category and reviews).</summary>
    Task<LedCalculatorSession?> GetWithRecommendationsAsync(Guid id, CancellationToken ct = default);
}

public interface ISmartHomeCalculatorSessionRepository : IRepository<SmartHomeCalculatorSession>
{
    Task<IReadOnlyList<SmartHomeCalculatorSession>> GetByUserIdAsync(Guid userId, CancellationToken ct = default);

    /// <summary>The session with its recommended products (and their category and reviews).</summary>
    Task<SmartHomeCalculatorSession?> GetWithRecommendationsAsync(Guid id, CancellationToken ct = default);
}
