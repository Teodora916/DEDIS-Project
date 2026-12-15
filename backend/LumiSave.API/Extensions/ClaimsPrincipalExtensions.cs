using System.Security.Claims;
using LumiSave.Domain.Exceptions;

namespace LumiSave.API.Extensions;

public static class ClaimsPrincipalExtensions
{
    /// <summary>Id of the logged-in user, or null for an anonymous request.</summary>
    public static Guid? FindUserId(this ClaimsPrincipal user)
        => Guid.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

    /// <summary>Id of the logged-in user; use only behind [Authorize].</summary>
    public static Guid GetUserId(this ClaimsPrincipal user)
        => user.FindUserId() ?? throw new UnauthorizedException();
}
