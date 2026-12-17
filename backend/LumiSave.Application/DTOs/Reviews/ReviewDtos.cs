using LumiSave.Application.DTOs.Common;

namespace LumiSave.Application.DTOs.Reviews;

public class ReviewDto
{
    public Guid Id { get; set; }
    /// <summary>First name and initial of the last name, e.g. "Ana P.".</summary>
    public string AuthorName { get; set; } = string.Empty;
    public int Rating { get; set; }
    public string? Title { get; set; }
    public string? Comment { get; set; }
    public bool IsVerifiedPurchase { get; set; }
    public DateTime CreatedAt { get; set; }
    /// <summary>True when the review belongs to the user who asked.</summary>
    public bool IsMine { get; set; }
}

public class ProductReviewsDto
{
    /// <summary>Over all approved reviews of the product, not only the current page.</summary>
    public double AverageRating { get; set; }
    public int ReviewCount { get; set; }
    /// <summary>Number of reviews for each rating 1 to 5.</summary>
    public Dictionary<int, int> RatingDistribution { get; set; } = [];
    public PagedResultDto<ReviewDto> Reviews { get; set; } = new();
    /// <summary>The logged-in user's review of this product, if any (also when it awaits approval).</summary>
    public ReviewDto? MyReview { get; set; }
}

public class ReviewQueryDto
{
    public const int MaxPageSize = 20;

    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 5;
}

public class CreateReviewDto
{
    public int Rating { get; set; }
    public string? Title { get; set; }
    public string? Comment { get; set; }
}
