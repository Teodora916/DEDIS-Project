using LumiSave.Application.DTOs.Admin;
using LumiSave.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LumiSave.API.Controllers.Admin;

/// <summary>Stripe payments recorded by the webhook, with refunds (FR-17). Refunding is done per order.</summary>
[ApiController]
[Route("api/admin/payments")]
[Authorize(Policy = "AdminOnly")]
public class AdminPaymentsController : ControllerBase
{
    private readonly IAdminPaymentService _payments;

    public AdminPaymentsController(IAdminPaymentService payments) => _payments = payments;

    [HttpGet]
    public async Task<ActionResult<AdminPaymentsDto>> Get([FromQuery] AdminPaymentQueryDto query, CancellationToken ct)
        => Ok(await _payments.GetPaymentsAsync(query, ct));
}
