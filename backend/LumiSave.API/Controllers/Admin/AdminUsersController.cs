using LumiSave.API.Extensions;
using LumiSave.Application.DTOs.Admin;
using LumiSave.Application.DTOs.Common;
using LumiSave.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LumiSave.API.Controllers.Admin;

/// <summary>User accounts (FR-15).</summary>
[ApiController]
[Route("api/admin/users")]
[Authorize(Policy = "AdminOnly")]
public class AdminUsersController : ControllerBase
{
    private readonly IAdminUserService _users;

    public AdminUsersController(IAdminUserService users) => _users = users;

    [HttpGet]
    public async Task<ActionResult<PagedResultDto<AdminUserDto>>> GetPaged([FromQuery] AdminUserQueryDto query, CancellationToken ct)
        => Ok(await _users.GetPagedAsync(query, User.GetUserId(), ct));

    /// <summary>Deactivating ends the user's sessions at once; they can no longer log in.</summary>
    [HttpPatch("{id:guid}/active")]
    public async Task<ActionResult<AdminUserDto>> SetActive(Guid id, SetUserActiveDto dto, CancellationToken ct)
        => Ok(await _users.SetActiveAsync(id, dto.IsActive, User.GetUserId(), ct));

    /// <summary>ADMIN or CUSTOMER; the user has to log in again.</summary>
    [HttpPatch("{id:guid}/role")]
    public async Task<ActionResult<AdminUserDto>> SetRole(Guid id, SetUserRoleDto dto, CancellationToken ct)
        => Ok(await _users.SetRoleAsync(id, dto.Role, User.GetUserId(), ct));
}
