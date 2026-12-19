using LumiSave.Application.DTOs.Admin;
using LumiSave.Application.DTOs.Common;
using LumiSave.Domain.Entities;
using LumiSave.Domain.Enums;
using LumiSave.Domain.Exceptions;
using LumiSave.Domain.Interfaces;
using Microsoft.AspNetCore.Identity;

namespace LumiSave.Application.Services;

/// <summary>
/// User administration (FR-16): list, activate/deactivate, change role. Both changes renew the security stamp, which
/// ends the user's current sessions (see SessionClaims). An admin cannot lock themselves out, and the last active
/// admin cannot be deactivated or demoted.
/// </summary>
public interface IAdminUserService
{
    Task<PagedResultDto<AdminUserDto>> GetPagedAsync(AdminUserQueryDto query, Guid currentUserId, CancellationToken ct = default);
    Task<AdminUserDto> SetActiveAsync(Guid userId, bool isActive, Guid currentUserId, CancellationToken ct = default);
    Task<AdminUserDto> SetRoleAsync(Guid userId, string role, Guid currentUserId, CancellationToken ct = default);
}

public class AdminUserService : IAdminUserService
{
    private readonly IUserRepository _userQueries;
    private readonly UserManager<ApplicationUser> _users;

    public AdminUserService(IUserRepository userQueries, UserManager<ApplicationUser> users)
    {
        _userQueries = userQueries;
        _users = users;
    }

    public async Task<PagedResultDto<AdminUserDto>> GetPagedAsync(AdminUserQueryDto q, Guid currentUserId, CancellationToken ct = default)
    {
        var query = new AdminUserQuery(
            Page: q.Page,
            PageSize: q.PageSize,
            Search: q.Search,
            Role: string.IsNullOrWhiteSpace(q.Role) ? null : q.Role,
            IsActive: q.Status switch { "active" => true, "inactive" => false, _ => null });

        var (items, total) = await _userQueries.GetAdminPagedAsync(query, ct);
        return new PagedResultDto<AdminUserDto>
        {
            Items = items.Select(s => ToDto(s, currentUserId)).ToList(),
            TotalCount = total,
            Page = q.Page,
            PageSize = q.PageSize
        };
    }

    public async Task<AdminUserDto> SetActiveAsync(Guid userId, bool isActive, Guid currentUserId, CancellationToken ct = default)
    {
        var user = await FindAsync(userId);
        if (user.IsActive == isActive) return await GetAsync(userId, currentUserId, ct);

        if (!isActive)
        {
            if (userId == currentUserId)
                throw new ConflictException("You cannot deactivate your own account.");
            if (await _users.IsInRoleAsync(user, Roles.Admin) && await _userQueries.CountActiveInRoleAsync(Roles.Admin, ct) <= 1)
                throw new ConflictException("The last active administrator cannot be deactivated.");
        }

        user.IsActive = isActive;
        if (!isActive)
        {
            // Ends the access token (stamp) and the refresh token
            user.RefreshToken = null;
            user.RefreshTokenExpiry = null;
        }
        Check(await _users.UpdateAsync(user));
        Check(await _users.UpdateSecurityStampAsync(user));
        return await GetAsync(userId, currentUserId, ct);
    }

    public async Task<AdminUserDto> SetRoleAsync(Guid userId, string role, Guid currentUserId, CancellationToken ct = default)
    {
        if (!Roles.All.Contains(role)) throw new ValidationException([$"Unknown role '{role}'."]);
        var user = await FindAsync(userId);
        var current = await _users.GetRolesAsync(user);
        if (current.Count == 1 && current[0] == role) return await GetAsync(userId, currentUserId, ct);

        if (current.Contains(Roles.Admin) && role != Roles.Admin)
        {
            if (userId == currentUserId)
                throw new ConflictException("You cannot remove your own administrator role.");
            if (user.IsActive && await _userQueries.CountActiveInRoleAsync(Roles.Admin, ct) <= 1)
                throw new ConflictException("The last active administrator cannot lose the role.");
        }

        Check(await _users.RemoveFromRolesAsync(user, current));
        Check(await _users.AddToRoleAsync(user, role));
        // The old token still says the old role: renewing the stamp makes the user log in again
        Check(await _users.UpdateSecurityStampAsync(user));
        return await GetAsync(userId, currentUserId, ct);
    }

    private async Task<ApplicationUser> FindAsync(Guid userId)
        => await _users.FindByIdAsync(userId.ToString()) ?? throw new NotFoundException("User", userId);

    private async Task<AdminUserDto> GetAsync(Guid userId, Guid currentUserId, CancellationToken ct)
        => ToDto(await _userQueries.GetSummaryAsync(userId, ct) ?? throw new NotFoundException("User", userId), currentUserId);

    private static AdminUserDto ToDto(UserSummary s, Guid currentUserId) => new()
    {
        Id = s.User.Id,
        FirstName = s.User.FirstName,
        LastName = s.User.LastName,
        Email = s.User.Email ?? string.Empty,
        Role = s.Role ?? Roles.Customer,
        IsActive = s.User.IsActive,
        CreatedAt = s.User.CreatedAt,
        PaidOrders = s.PaidOrders,
        TotalSpent = s.Spent,
        IsCurrentUser = s.User.Id == currentUserId
    };

    private static void Check(IdentityResult result)
    {
        if (!result.Succeeded) throw new ValidationException(result.Errors.Select(e => e.Description));
    }
}
