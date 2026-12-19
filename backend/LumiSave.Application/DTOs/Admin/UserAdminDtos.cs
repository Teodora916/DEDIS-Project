namespace LumiSave.Application.DTOs.Admin;

/// <summary>Query string of GET /api/admin/users.</summary>
public class AdminUserQueryDto
{
    public const int MaxPageSize = 50;
    public static readonly string[] Statuses = ["all", "active", "inactive"];

    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    /// <summary>E-mail or name.</summary>
    public string? Search { get; set; }
    /// <summary>ADMIN or CUSTOMER.</summary>
    public string? Role { get; set; }
    /// <summary>all (default), active or inactive.</summary>
    public string? Status { get; set; }
}

public class AdminUserDto
{
    public Guid Id { get; set; }
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
    /// <summary>Orders with a confirmed Stripe payment.</summary>
    public int PaidOrders { get; set; }
    /// <summary>Paid minus refunded, RSD.</summary>
    public decimal TotalSpent { get; set; }
    /// <summary>True for the admin who is looking: they cannot deactivate or demote themselves.</summary>
    public bool IsCurrentUser { get; set; }
}

public class SetUserActiveDto
{
    public bool IsActive { get; set; }
}

public class SetUserRoleDto
{
    public string Role { get; set; } = string.Empty;
}
