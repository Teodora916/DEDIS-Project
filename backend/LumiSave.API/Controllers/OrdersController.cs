using LumiSave.API.Extensions;
using LumiSave.Application.DTOs.Common;
using LumiSave.Application.DTOs.Orders;
using LumiSave.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LumiSave.API.Controllers;

/// <summary>Checkout and the logged-in user's orders.</summary>
[ApiController]
[Route("api/orders")]
[Authorize]
public class OrdersController : ControllerBase
{
    private readonly IOrderService _orders;

    public OrdersController(IOrderService orders) => _orders = orders;

    /// <summary>Creates a Pending order from the cart and returns the Stripe Checkout page to redirect to.</summary>
    [HttpPost("checkout")]
    public async Task<ActionResult<CheckoutSessionDto>> Checkout([FromBody] CheckoutDto dto, CancellationToken ct)
        => Ok(await _orders.CheckoutAsync(User.GetUserId(), dto, ct));

    [HttpGet]
    public async Task<ActionResult<PagedResultDto<OrderSummaryDto>>> GetMine([FromQuery] OrderQueryDto query, CancellationToken ct)
        => Ok(await _orders.GetMineAsync(User.GetUserId(), query, ct));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<OrderDetailDto>> Get(Guid id, CancellationToken ct)
        => Ok(await _orders.GetAsync(User.GetUserId(), id, ct));
}
