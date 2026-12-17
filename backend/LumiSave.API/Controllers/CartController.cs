using LumiSave.API.Extensions;
using LumiSave.Application.DTOs.Cart;
using LumiSave.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LumiSave.API.Controllers;

/// <summary>The logged-in user's cart (FR-09). Lines are addressed by product id; guests only preview.</summary>
[ApiController]
[Route("api/cart")]
[Authorize]
public class CartController : ControllerBase
{
    private readonly ICartService _cart;

    public CartController(ICartService cart) => _cart = cart;

    [HttpGet]
    public async Task<ActionResult<CartDto>> Get(CancellationToken ct)
        => Ok(await _cart.GetAsync(User.GetUserId(), ct));

    [HttpPost("items")]
    public async Task<ActionResult<CartDto>> Add([FromBody] AddCartItemDto dto, CancellationToken ct)
        => Ok(await _cart.AddAsync(User.GetUserId(), dto, ct));

    [HttpPut("items/{productId:guid}")]
    public async Task<ActionResult<CartDto>> Update(Guid productId, [FromBody] UpdateCartItemDto dto, CancellationToken ct)
        => Ok(await _cart.UpdateAsync(User.GetUserId(), productId, dto, ct));

    [HttpDelete("items/{productId:guid}")]
    public async Task<ActionResult<CartDto>> Remove(Guid productId, CancellationToken ct)
        => Ok(await _cart.RemoveAsync(User.GetUserId(), productId, ct));

    [HttpDelete]
    public async Task<IActionResult> Clear(CancellationToken ct)
    {
        await _cart.ClearAsync(User.GetUserId(), ct);
        return NoContent();
    }

    /// <summary>Prices a guest cart kept in the browser; nothing is stored.</summary>
    [AllowAnonymous]
    [HttpPost("preview")]
    public async Task<ActionResult<CartDto>> Preview([FromBody] MergeCartDto dto, CancellationToken ct)
        => Ok(await _cart.PreviewAsync(dto, ct));

    /// <summary>Merges the guest cart from the browser after login.</summary>
    [HttpPost("merge")]
    public async Task<ActionResult<CartDto>> Merge([FromBody] MergeCartDto dto, CancellationToken ct)
        => Ok(await _cart.MergeAsync(User.GetUserId(), dto, ct));
}
