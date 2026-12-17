using LumiSave.Application.DTOs.Common;
using LumiSave.Application.DTOs.Reviews;
using LumiSave.Application.Mappings;
using LumiSave.Domain.Entities;
using LumiSave.Domain.Exceptions;
using LumiSave.Domain.Interfaces;

namespace LumiSave.Application.Services;

/// <summary>
/// Product reviews. Anyone can read them; a logged-in user can write one review per product, marked as a
/// verified purchase when the user has a paid order with that product. Authors delete their own reviews,
/// admins any review.
/// </summary>
public interface IReviewService
{
    Task<ProductReviewsDto> GetForProductAsync(Guid productId, Guid? userId, ReviewQueryDto query, CancellationToken ct = default);
    Task<ReviewDto> CreateAsync(Guid userId, Guid productId, CreateReviewDto dto, CancellationToken ct = default);
    Task DeleteAsync(Guid userId, bool isAdmin, Guid productId, Guid reviewId, CancellationToken ct = default);
}

public class ReviewService : IReviewService
{
    private readonly IReviewRepository _reviews;
    private readonly IProductRepository _products;

    public ReviewService(IReviewRepository reviews, IProductRepository products)
    {
        _reviews = reviews;
        _products = products;
    }

    public async Task<ProductReviewsDto> GetForProductAsync(
        Guid productId, Guid? userId, ReviewQueryDto query, CancellationToken ct = default)
    {
        await EnsureProductAsync(productId, ct);

        var counts = await _reviews.GetRatingCountsAsync(productId, ct);
        var total = counts.Values.Sum();
        var (items, filtered) = await _reviews.GetPagedByProductAsync(productId, query.Page, query.PageSize, ct);
        var mine = userId is { } id ? await _reviews.GetByUserAndProductAsync(id, productId, ct) : null;

        return new ProductReviewsDto
        {
            AverageRating = total == 0 ? 0 : Math.Round(counts.Sum(c => c.Key * c.Value) / (double)total, 1),
            ReviewCount = total,
            RatingDistribution = Enumerable.Range(1, 5).ToDictionary(r => r, r => counts.GetValueOrDefault(r)),
            Reviews = new PagedResultDto<ReviewDto>
            {
                Items = items.Select(r => r.ToDto(userId)).ToList(),
                TotalCount = filtered,
                Page = query.Page,
                PageSize = query.PageSize
            },
            MyReview = mine?.ToDto(userId)
        };
    }

    public async Task<ReviewDto> CreateAsync(Guid userId, Guid productId, CreateReviewDto dto, CancellationToken ct = default)
    {
        await EnsureProductAsync(productId, ct);

        if (await _reviews.GetByUserAndProductAsync(userId, productId, ct) is not null)
            throw new ConflictException("You have already reviewed this product.");

        var review = new Review
        {
            ProductId = productId,
            UserId = userId,
            Rating = dto.Rating,
            Title = Clean(dto.Title),
            Comment = Clean(dto.Comment),
            IsVerifiedPurchase = await _reviews.HasPurchasedAsync(userId, productId, ct)
        };
        await _reviews.AddAsync(review, ct);

        // Reload with the author for the response
        var created = await _reviews.GetByUserAndProductAsync(userId, productId, ct);
        return created!.ToDto(userId);
    }

    public async Task DeleteAsync(Guid userId, bool isAdmin, Guid productId, Guid reviewId, CancellationToken ct = default)
    {
        var review = await _reviews.GetByIdAsync(reviewId, ct);

        // Someone else's review looks the same as a missing one
        if (review is null || review.ProductId != productId || (!isAdmin && review.UserId != userId))
            throw new NotFoundException("Review", reviewId);

        await _reviews.RemoveAsync(review, ct);
    }

    private async Task EnsureProductAsync(Guid productId, CancellationToken ct)
    {
        if ((await _products.GetActiveByIdsAsync([productId], ct)).Count == 0)
            throw new NotFoundException("Product", productId);
    }

    private static string? Clean(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();
}
