using LumiSave.Domain.Entities;

namespace LumiSave.Domain.Interfaces;

/// <summary>Filters of the admin user list (FR-15).</summary>
public sealed record AdminUserQuery(
    int Page = 1,
    int PageSize = 20,
    string? Search = null,
    string? Role = null,
    bool? IsActive = null);

/// <summary>A user with their role and what they paid (refunds deducted).</summary>
public sealed record UserSummary(ApplicationUser User, string? Role, int PaidOrders, decimal Spent);

/// <summary>Read side of the user administration; changes go through Identity's UserManager.</summary>
public interface IUserRepository
{
    /// <summary>One page of users, newest first.</summary>
    Task<(IReadOnlyList<UserSummary> Items, int Total)> GetAdminPagedAsync(AdminUserQuery query, CancellationToken ct = default);

    Task<UserSummary?> GetSummaryAsync(Guid userId, CancellationToken ct = default);

    /// <summary>Active users with the given role.</summary>
    Task<int> CountActiveInRoleAsync(string role, CancellationToken ct = default);
}
