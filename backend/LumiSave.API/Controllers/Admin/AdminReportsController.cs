using LumiSave.Application.DTOs.Admin;
using LumiSave.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LumiSave.API.Controllers.Admin;

/// <summary>Sales reports (FR-17; NFR-02: Admin role only).</summary>
[ApiController]
[Route("api/admin/reports")]
[Authorize(Policy = "AdminOnly")]
public class AdminReportsController : ControllerBase
{
    private readonly IReportService _reports;

    public AdminReportsController(IReportService reports) => _reports = reports;

    /// <summary>Revenue per day, week or month, best-selling products and categories in a date range.</summary>
    [HttpGet("sales")]
    public async Task<ActionResult<SalesReportDto>> Sales([FromQuery] SalesReportQueryDto query, CancellationToken ct)
        => Ok(await _reports.GetSalesReportAsync(query, ct));
}
