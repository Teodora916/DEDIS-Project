using LumiSave.API.Extensions;
using LumiSave.Application.DTOs.Calculator;
using LumiSave.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LumiSave.API.Controllers;

/// <summary>
/// Savings calculators. Calculating is open to everyone (FR-01 to FR-03); saving and reopening
/// calculations requires an account (FR-06).
/// </summary>
[ApiController]
[Route("api/calculator")]
public class CalculatorController : ControllerBase
{
    private readonly ILedCalculatorService _led;
    private readonly ISmartHomeCalculatorService _smartHome;
    private readonly ISystemSettingService _settings;

    public CalculatorController(
        ILedCalculatorService led,
        ISmartHomeCalculatorService smartHome,
        ISystemSettingService settings)
    {
        _led = led;
        _smartHome = smartHome;
        _settings = settings;
    }

    /// <summary>The EPS price list and CO2 factor the calculators use (editable by the admin, FR-18).</summary>
    [HttpGet("tariff")]
    public async Task<ActionResult<TariffInfoDto>> GetTariff(CancellationToken ct)
        => Ok(await _settings.GetTariffInfoAsync(ct));

    [HttpPost("led")]
    public async Task<ActionResult<LedCalculatorResultDto>> CalculateLed(
        [FromBody] LedCalculatorInputDto dto, CancellationToken ct)
        => Ok(await _led.CalculateAsync(dto, ct));

    [Authorize]
    [HttpPost("sessions/led")]
    public async Task<ActionResult<LedCalculatorResultDto>> SaveLed(
        [FromBody] LedCalculatorInputDto dto, CancellationToken ct)
        => Ok(await _led.CalculateAndSaveAsync(dto, User.GetUserId(), ct));

    [Authorize]
    [HttpGet("sessions/led")]
    public async Task<ActionResult<IReadOnlyList<CalculatorSessionSummaryDto>>> GetLedSessions(CancellationToken ct)
        => Ok(await _led.GetUserSessionsAsync(User.GetUserId(), ct));

    [Authorize]
    [HttpGet("sessions/led/{id:guid}")]
    public async Task<ActionResult<SavedCalculationDto<LedCalculatorInputDto, LedCalculatorResultDto>>> GetLedSession(Guid id, CancellationToken ct)
        => Ok(await _led.GetSessionAsync(id, User.GetUserId(), ct));

    [Authorize]
    [HttpDelete("sessions/led/{id:guid}")]
    public async Task<IActionResult> DeleteLedSession(Guid id, CancellationToken ct)
    {
        await _led.DeleteSessionAsync(id, User.GetUserId(), ct);
        return NoContent();
    }

    // ─── Smart home ───

    [HttpPost("smarthome")]
    public async Task<ActionResult<SmartHomeCalculatorResultDto>> CalculateSmartHome(
        [FromBody] SmartHomeCalculatorInputDto dto, CancellationToken ct)
        => Ok(await _smartHome.CalculateAsync(dto, ct));

    [Authorize]
    [HttpPost("sessions/smarthome")]
    public async Task<ActionResult<SmartHomeCalculatorResultDto>> SaveSmartHome(
        [FromBody] SmartHomeCalculatorInputDto dto, CancellationToken ct)
        => Ok(await _smartHome.CalculateAndSaveAsync(dto, User.GetUserId(), ct));

    [Authorize]
    [HttpGet("sessions/smarthome")]
    public async Task<ActionResult<IReadOnlyList<CalculatorSessionSummaryDto>>> GetSmartHomeSessions(CancellationToken ct)
        => Ok(await _smartHome.GetUserSessionsAsync(User.GetUserId(), ct));

    [Authorize]
    [HttpGet("sessions/smarthome/{id:guid}")]
    public async Task<ActionResult<SavedCalculationDto<SmartHomeCalculatorInputDto, SmartHomeCalculatorResultDto>>> GetSmartHomeSession(Guid id, CancellationToken ct)
        => Ok(await _smartHome.GetSessionAsync(id, User.GetUserId(), ct));

    [Authorize]
    [HttpDelete("sessions/smarthome/{id:guid}")]
    public async Task<IActionResult> DeleteSmartHomeSession(Guid id, CancellationToken ct)
    {
        await _smartHome.DeleteSessionAsync(id, User.GetUserId(), ct);
        return NoContent();
    }
}
