using LumiSave.Application.DTOs.Settings;
using LumiSave.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LumiSave.API.Controllers.Admin;

/// <summary>
/// Calculation and shop parameters: EPS tariff, CO2 factor, delivery and VAT (FR-18). The calculators and the cart
/// read them on every request, so a change applies at once; saved calculations keep the results they had.
/// </summary>
[ApiController]
[Route("api/admin/settings")]
[Authorize(Policy = "AdminOnly")]
public class AdminSettingsController : ControllerBase
{
    private readonly ISystemSettingService _settings;

    public AdminSettingsController(ISystemSettingService settings) => _settings = settings;

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<SystemSettingDto>>> GetAll(CancellationToken ct) => Ok(await _settings.GetAllAsync(ct));

    /// <summary>Saves several values at once; the whole set is checked first and nothing is saved if a rule is broken.</summary>
    [HttpPut]
    public async Task<ActionResult<IReadOnlyList<SystemSettingDto>>> Update(UpdateSystemSettingsDto dto, CancellationToken ct)
        => Ok(await _settings.UpdateManyAsync(dto.Values, ct));
}
