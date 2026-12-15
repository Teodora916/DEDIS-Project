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

    public CalculatorController(ILedCalculatorService led)
    {
        _led = led;
    }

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
    public async Task<ActionResult<LedCalculatorResultDto>> GetLedSession(Guid id, CancellationToken ct)
        => Ok(await _led.GetSessionAsync(id, User.GetUserId(), ct));

    [Authorize]
    [HttpDelete("sessions/led/{id:guid}")]
    public async Task<IActionResult> DeleteLedSession(Guid id, CancellationToken ct)
    {
        await _led.DeleteSessionAsync(id, User.GetUserId(), ct);
        return NoContent();
    }
}
