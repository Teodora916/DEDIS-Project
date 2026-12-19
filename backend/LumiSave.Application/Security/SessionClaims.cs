using LumiSave.Domain.Entities;

namespace LumiSave.Application.Security;

/// <summary>
/// An access token carries the user's Identity security stamp. Every request compares it with the database, so
/// deactivating a user or changing their role (both renew the stamp) ends their sessions at once, not when the
/// 60-minute token expires (FR-16).
/// </summary>
public static class SessionClaims
{
    public const string SecurityStamp = "lumisave_stamp";

    public static bool IsValid(ApplicationUser? user, string? tokenStamp)
        => user is { IsActive: true }
           && !string.IsNullOrEmpty(tokenStamp)
           && string.Equals(user.SecurityStamp, tokenStamp, StringComparison.Ordinal);
}
