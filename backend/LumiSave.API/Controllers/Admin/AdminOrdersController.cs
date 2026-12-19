using LumiSave.Application.DTOs.Admin;
using LumiSave.Application.DTOs.Common;
using LumiSave.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LumiSave.API.Controllers.Admin;

/// <summary>All customers' orders and their fulfilment steps (FR-15).</summary>
[ApiController]
[Route("api/admin/orders")]
[Authorize(Policy = "AdminOnly")]
public class AdminOrdersController : ControllerBase
{
    private readonly IAdminOrderService _orders;
    private readonly IAdminPaymentService _payments;

    public AdminOrdersController(IAdminOrderService orders, IAdminPaymentService payments)
    {
        _orders = orders;
        _payments = payments;
    }

    [HttpGet]
    public async Task<ActionResult<PagedResultDto<AdminOrderRowDto>>> GetPaged([FromQuery] AdminOrderQueryDto query, CancellationToken ct)
        => Ok(await _orders.GetPagedAsync(query, ct));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<AdminOrderDetailDto>> Get(Guid id, CancellationToken ct)
        => Ok(await _orders.GetAsync(id, ct));

    /// <summary>
    /// Moves a paid order forward (Processing, Shipped, Delivered, Completed) and e-mails the customer.
    /// Paid and Refunded are refused (422): they come from Stripe only.
    /// </summary>
    [HttpPatch("{id:guid}/status")]
    public async Task<ActionResult<AdminOrderDetailDto>> UpdateStatus(Guid id, UpdateOrderStatusDto dto, CancellationToken ct)
        => Ok(await _orders.UpdateStatusAsync(id, dto.Status, ct));

    /// <summary>
    /// Refunds the order's Stripe payment, fully (no amount) or in part (FR-17). A full refund makes the order
    /// Refunded and can put the items back in stock; the customer gets an e-mail.
    /// </summary>
    [HttpPost("{id:guid}/refund")]
    public async Task<ActionResult<AdminOrderDetailDto>> Refund(Guid id, RefundOrderDto dto, CancellationToken ct)
        => Ok(await _payments.RefundAsync(id, dto, ct));
}
