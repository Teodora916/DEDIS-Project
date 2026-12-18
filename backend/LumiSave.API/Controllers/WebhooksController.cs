using LumiSave.Application.Services;
using Microsoft.AspNetCore.Mvc;

namespace LumiSave.API.Controllers;

/// <summary>
/// Stripe calls this without a user token; the signature check in the service is the authentication.
/// An invalid signature answers 400; any other failure answers 500 so that Stripe retries the event later.
/// </summary>
[ApiController]
[Route("api/webhooks")]
[ApiExplorerSettings(IgnoreApi = true)]
public class WebhooksController : ControllerBase
{
    private readonly IWebhookService _webhooks;

    public WebhooksController(IWebhookService webhooks) => _webhooks = webhooks;

    [HttpPost("stripe")]
    public async Task<IActionResult> Stripe(CancellationToken ct)
    {
        // The signature covers the exact bytes, so the body is read raw instead of model-bound
        using var reader = new StreamReader(Request.Body);
        var payload = await reader.ReadToEndAsync(ct);

        await _webhooks.HandleStripeEventAsync(payload, Request.Headers["Stripe-Signature"].ToString(), ct);
        return Ok();
    }
}
