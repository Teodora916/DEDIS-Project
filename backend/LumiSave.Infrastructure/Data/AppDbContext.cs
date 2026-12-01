using Microsoft.EntityFrameworkCore;

namespace LumiSave.Infrastructure.Data;

/// <summary>EF Core context. Entity sets are added together with the domain model.</summary>
public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }
}
