using LumiSave.API.Extensions;
using LumiSave.Application.DTOs.Reviews;
using LumiSave.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LumiSave.API.Controllers;

/// <summary>Reviews of one product. Reading is public; a token, when sent, also returns the caller's own review.</summary>
[ApiController]
[Route("api/products/{productId:guid}/reviews")]
public class ReviewsController : ControllerBase
{
    private readonly IReviewService _reviews;

    public ReviewsController(IReviewService reviews) => _reviews = reviews;

    [HttpGet]
    public async Task<ActionResult<ProductReviewsDto>> Get(Guid productId, [FromQuery] ReviewQueryDto query, CancellationToken ct)
        => Ok(await _reviews.GetForProductAsync(productId, User.FindUserId(), query, ct));

    [Authorize]
    [HttpPost]
    public async Task<ActionResult<ReviewDto>> Create(Guid productId, [FromBody] CreateReviewDto dto, CancellationToken ct)
        => Ok(await _reviews.CreateAsync(User.GetUserId(), productId, dto, ct));

    [Authorize]
    [HttpDelete("{reviewId:guid}")]
    public async Task<IActionResult> Delete(Guid productId, Guid reviewId, CancellationToken ct)
    {
        await _reviews.DeleteAsync(User.GetUserId(), User.IsInRole("ADMIN"), productId, reviewId, ct);
        return NoContent();
    }
}
