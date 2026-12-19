using LumiSave.Application.DTOs.Admin;
using LumiSave.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LumiSave.API.Controllers.Admin;

/// <summary>Overview for the admin dashboard (NFR-02: Admin role only).</summary>
[ApiController]
[Route("api/admin/dashboard")]
[Authorize(Policy = "AdminOnly")]
public class AdminDashboardController : ControllerBase
{
    private readonly IReportService _reports;

    public AdminDashboardController(IReportService reports) => _reports = reports;

    [HttpGet]
    public async Task<ActionResult<AdminDashboardDto>> Get(CancellationToken ct) => Ok(await _reports.GetDashboardAsync(ct));
}
