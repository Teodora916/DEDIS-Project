using LumiSave.Domain.Entities;

namespace LumiSave.Domain.Interfaces;

/// <summary>Reviews; unapproved ones are hidden by a query filter unless stated otherwise.</summary>
public interface IReviewRepository : IRepository<Review>
{
    /// <summary>One page of a product's reviews with their authors, newest first.</summary>
    Task<(IReadOnlyList<Review> Items, int Total)> GetPagedByProductAsync(
        Guid productId, int page, int pageSize, CancellationToken ct = default);

    /// <summary>Number of reviews per rating (only ratings that occur).</summary>
    Task<Dictionary<int, int>> GetRatingCountsAsync(Guid productId, CancellationToken ct = default);

    /// <summary>The user's review of a product with its author, including an unapproved one.</summary>
    Task<Review?> GetByUserAndProductAsync(Guid userId, Guid productId, CancellationToken ct = default);

    /// <summary>True when the user has a paid order containing the product.</summary>
    Task<bool> HasPurchasedAsync(Guid userId, Guid productId, CancellationToken ct = default);

    Task RemoveAsync(Review review, CancellationToken ct = default);
}
