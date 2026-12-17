using LumiSave.API.Extensions;
using LumiSave.Application.DTOs.Wishlist;
using LumiSave.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LumiSave.API.Controllers;

/// <summary>The logged-in user's wishlist. Items are addressed by product id.</summary>
[ApiController]
[Route("api/wishlist")]
[Authorize]
public class WishlistController : ControllerBase
{
    private readonly IWishlistService _wishlist;

    public WishlistController(IWishlistService wishlist) => _wishlist = wishlist;

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<WishlistItemDto>>> Get(CancellationToken ct)
        => Ok(await _wishlist.GetAsync(User.GetUserId(), ct));

    [HttpPost("items")]
    public async Task<ActionResult<IReadOnlyList<WishlistItemDto>>> Add([FromBody] AddWishlistItemDto dto, CancellationToken ct)
        => Ok(await _wishlist.AddAsync(User.GetUserId(), dto, ct));

    [HttpDelete("items/{productId:guid}")]
    public async Task<ActionResult<IReadOnlyList<WishlistItemDto>>> Remove(Guid productId, CancellationToken ct)
        => Ok(await _wishlist.RemoveAsync(User.GetUserId(), productId, ct));
}
