using LumiSave.Domain.Entities;
using LumiSave.Domain.Interfaces;
using LumiSave.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LumiSave.Infrastructure.Repositories;

public class UserRepository : IUserRepository
{
    private readonly AppDbContext _context;

    public UserRepository(AppDbContext context) => _context = context;

    // The role subqueries are written inline: EF cannot translate a call to a helper method inside a query

    /// <summary>Role, number of paid orders and net amount paid, in one SQL query.</summary>
    private IQueryable<UserSummary> Summaries(IQueryable<ApplicationUser> users)
        => users.Select(u => new UserSummary(
            u,
            _context.Roles
                .Where(r => _context.UserRoles.Any(ur => ur.UserId == u.Id && ur.RoleId == r.Id))
                .Select(r => r.Name)
                .FirstOrDefault(),
            _context.Orders.Count(o => o.UserId == u.Id && o.StripeTransaction != null),
            _context.Orders
                .Where(o => o.UserId == u.Id && o.StripeTransaction != null)
                .Sum(o => (decimal?)(o.StripeTransaction!.Amount - (o.StripeTransaction.RefundedAmount ?? 0m))) ?? 0m));

    public async Task<(IReadOnlyList<UserSummary> Items, int Total)> GetAdminPagedAsync(AdminUserQuery q, CancellationToken ct = default)
    {
        var users = _context.Users.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(q.Search))
        {
            var term = q.Search.Trim();
            var pattern = $"%{term.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_")}%";
            users = users.Where(u =>
                EF.Functions.ILike(u.Email!, pattern, "\\") ||
                EF.Functions.ILike(u.FirstName + " " + u.LastName, pattern, "\\"));
        }
        if (!string.IsNullOrWhiteSpace(q.Role))
            users = users.Where(u => _context.UserRoles.Any(ur =>
                ur.UserId == u.Id && _context.Roles.Any(r => r.Id == ur.RoleId && r.Name == q.Role)));
        if (q.IsActive.HasValue)
            users = users.Where(u => u.IsActive == q.IsActive.Value);

        var total = await users.CountAsync(ct);
        var items = await Summaries(users.OrderByDescending(u => u.CreatedAt).ThenBy(u => u.Email)
                .Skip((q.Page - 1) * q.PageSize)
                .Take(q.PageSize))
            .ToListAsync(ct);
        return (items, total);
    }

    public async Task<UserSummary?> GetSummaryAsync(Guid userId, CancellationToken ct = default)
        => await Summaries(_context.Users.AsNoTracking().Where(u => u.Id == userId)).FirstOrDefaultAsync(ct);

    public async Task<int> CountActiveInRoleAsync(string role, CancellationToken ct = default)
        => await _context.Users.CountAsync(u => u.IsActive && _context.UserRoles.Any(ur =>
            ur.UserId == u.Id && _context.Roles.Any(r => r.Id == ur.RoleId && r.Name == role)), ct);
}
