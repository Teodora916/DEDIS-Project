using System.Security.Claims;
using System.Text;
using FluentValidation;
using FluentValidation.AspNetCore;
using LumiSave.API.Middleware;
using LumiSave.Application;
using LumiSave.Application.Interfaces;
using LumiSave.Application.Security;
using LumiSave.Application.Services;
using LumiSave.Domain.Entities;
using LumiSave.Domain.Interfaces;
using LumiSave.Infrastructure.Data;
using LumiSave.Infrastructure.Repositories;
using LumiSave.Infrastructure.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;

var builder = WebApplication.CreateBuilder(args);

// ─── 1. Database (PostgreSQL through EF Core) ───
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(
        builder.Configuration.GetConnectionString("Default"),
        npgsql => npgsql.MigrationsAssembly("LumiSave.Infrastructure")));

// ─── 2. ASP.NET Core Identity ───
// Passwords: PBKDF2-HMAC-SHA512 with a random 128-bit salt per user (Identity format v3).
// 220,000 iterations = OWASP Password Storage Cheat Sheet minimum for PBKDF2-HMAC-SHA512.
// Salt, iteration count and hash are packed together in AspNetUsers.PasswordHash; hashes
// made with fewer iterations are upgraded automatically on the user's next login.
builder.Services.Configure<PasswordHasherOptions>(o => o.IterationCount = 220_000);
builder.Services.AddIdentityCore<ApplicationUser>(options =>
    {
        options.Password.RequireDigit = true;
        options.Password.RequireLowercase = true;
        options.Password.RequireUppercase = true;
        options.Password.RequireNonAlphanumeric = true;
        options.Password.RequiredLength = 8;
        options.User.RequireUniqueEmail = true;
        options.Lockout.MaxFailedAccessAttempts = 5;
        options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(5);
    })
    .AddRoles<IdentityRole<Guid>>()
    .AddEntityFrameworkStores<AppDbContext>()
    .AddSignInManager()
    .AddDefaultTokenProviders();

// ─── 3. JWT bearer authentication (stateless) ───
var jwtKey = builder.Configuration["Jwt:Key"];
if (string.IsNullOrWhiteSpace(jwtKey) || jwtKey.Length < 32)
    throw new InvalidOperationException(
        "Jwt:Key must be set to at least 32 characters (environment variable Jwt__Key or dotnet user-secrets).");

// The seeded admin account gets its password from configuration (Seed__AdminPassword); only development has a
// default, because the repository is public and a known password would open the admin panel of the live site
var adminPassword = builder.Configuration["Seed:AdminPassword"];
if (string.IsNullOrWhiteSpace(adminPassword))
{
    if (!builder.Environment.IsDevelopment())
        throw new InvalidOperationException(
            "Seed:AdminPassword must be set outside development (environment variable Seed__AdminPassword).");
    adminPassword = "Admin123!";
}

builder.Services.AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
        options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ClockSkew = TimeSpan.FromMinutes(1)
        };
        // A token stops working as soon as the user is deactivated or their role changes (see SessionClaims)
        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = async context =>
            {
                var users = context.HttpContext.RequestServices.GetRequiredService<UserManager<ApplicationUser>>();
                var id = context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
                var user = id is null ? null : await users.FindByIdAsync(id);
                if (!SessionClaims.IsValid(user, context.Principal?.FindFirstValue(SessionClaims.SecurityStamp)))
                    context.Fail("The session is no longer valid.");
            }
        };
    });

builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("AdminOnly", p => p.RequireRole("ADMIN"));
    options.AddPolicy("CustomerOrAdmin", p => p.RequireRole("CUSTOMER", "ADMIN"));
});

// ─── 4. Validation ───
builder.Services.AddFluentValidationAutoValidation();
builder.Services.AddValidatorsFromAssembly(typeof(ApplicationAssemblyMarker).Assembly);

// ─── 5. Application services (dependency injection) ───
builder.Services.AddScoped(typeof(IRepository<>), typeof(GenericRepository<>));
builder.Services.AddScoped<IAuthService, AuthService>();

// Calculation parameters (EPS tariff, CO2 factor)
builder.Services.AddScoped<ISystemSettingRepository, SystemSettingRepository>();
builder.Services.AddScoped<ISystemSettingService, SystemSettingService>();

// Catalogue (FR-08)
builder.Services.AddScoped<IProductRepository, ProductRepository>();
builder.Services.AddScoped<ICategoryRepository, CategoryRepository>();
builder.Services.AddScoped<IProductService, ProductService>();
builder.Services.AddScoped<ICategoryService, CategoryService>();

// Cart (FR-09)
builder.Services.AddScoped<ICartRepository, CartRepository>();
builder.Services.AddScoped<ICartService, CartService>();

// Wishlist
builder.Services.AddScoped<IWishlistRepository, WishlistRepository>();
builder.Services.AddScoped<IWishlistService, WishlistService>();

// Reviews
builder.Services.AddScoped<IReviewRepository, ReviewRepository>();
builder.Services.AddScoped<IReviewService, ReviewService>();

// Orders and Stripe checkout (test mode only, NFR-03)
builder.Services.Configure<StripeOptions>(builder.Configuration.GetSection(StripeOptions.Section));
builder.Services.AddSingleton(new CheckoutUrls(builder.Configuration["Frontend:BaseUrl"] ?? "http://localhost:5173"));
builder.Services.AddScoped<IStripeService, StripeService>();
builder.Services.AddScoped<IOrderRepository, OrderRepository>();
builder.Services.AddScoped<IOrderService, OrderService>();
builder.Services.AddScoped<IStripeTransactionRepository, StripeTransactionRepository>();
builder.Services.AddScoped<IUnitOfWork, UnitOfWork>();
builder.Services.AddScoped<IWebhookService, WebhookService>();

// Email (TB-8): Mailpit locally, any SMTP server in production
builder.Services.Configure<EmailOptions>(builder.Configuration.GetSection(EmailOptions.Section));
builder.Services.AddScoped<IEmailService, EmailService>();

// Administration (FR-13 to FR-18), behind the AdminOnly policy
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddScoped<IReportRepository, ReportRepository>();
builder.Services.AddScoped<IReportService, ReportService>();
builder.Services.AddScoped<IAdminProductService, AdminProductService>();
builder.Services.AddScoped<IAdminCategoryService, AdminCategoryService>();
builder.Services.AddScoped<IAdminOrderService, AdminOrderService>();
builder.Services.AddScoped<IUserRepository, UserRepository>();
builder.Services.AddScoped<IAdminUserService, AdminUserService>();
builder.Services.AddScoped<IAdminPaymentService, AdminPaymentService>();

// Calculators (FR-01 to FR-03, FR-06)
builder.Services.AddScoped<ILedCalculatorSessionRepository, LedCalculatorSessionRepository>();
builder.Services.AddScoped<ILedCalculatorService, LedCalculatorService>();
builder.Services.AddScoped<ISmartHomeCalculatorSessionRepository, SmartHomeCalculatorSessionRepository>();
builder.Services.AddScoped<ISmartHomeCalculatorService, SmartHomeCalculatorService>();

// ─── 6. Reverse proxy (Render ends TLS and forwards plain HTTP) and CORS for the separately hosted React client ───
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    // The proxy's address is not fixed on Render, and the container is reachable only through it
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});

var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:5173"];
builder.Services.AddCors(o => o.AddPolicy("ReactApp", p => p
    .WithOrigins(allowedOrigins).AllowAnyMethod().AllowAnyHeader().AllowCredentials()));

// ─── 7. Controllers and OpenAPI ───
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "LumiSave API",
        Version = "v1",
        Description = "Energy-savings calculator and lighting e-shop"
    });
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Paste the access token returned by /api/auth/login"
    });
    options.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
            },
            []
        }
    });
});

var app = builder.Build();

await InitialiseDatabaseAsync(app, adminPassword);

app.UseForwardedHeaders();
app.UseExceptionMiddleware();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors("ReactApp");
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.MapGet("/api/health", async (AppDbContext db) =>
    Results.Ok(new { status = "ok", database = await db.Database.CanConnectAsync() }));

app.Run();

// Applies EF Core migrations when the project has them; otherwise creates the
// schema straight from the model (first run before `dotnet ef migrations add`).
// Then seeds roles, the admin account, categories, products and settings.
static async Task InitialiseDatabaseAsync(WebApplication app, string adminPassword)
{
    using var scope = app.Services.CreateScope();
    var services = scope.ServiceProvider;
    var logger = services.GetRequiredService<ILogger<Program>>();

    try
    {
        var context = services.GetRequiredService<AppDbContext>();
        if (context.Database.GetMigrations().Any())
        {
            // A database made by EnsureCreated has the tables but no migration history, so migrating it would fail
            // half-way on "relation already exists". Say what to do instead.
            if (!(await context.Database.GetAppliedMigrationsAsync()).Any()
                && await context.GetService<IRelationalDatabaseCreator>().HasTablesAsync())
                throw new InvalidOperationException(
                    "The database was created without migrations. Recreate it (docker compose down -v) so the " +
                    "migrations can build it.");
            await context.Database.MigrateAsync();
        }
        else
            await context.Database.EnsureCreatedAsync();

        await DataSeeder.SeedAsync(
            context,
            services.GetRequiredService<UserManager<ApplicationUser>>(),
            services.GetRequiredService<RoleManager<IdentityRole<Guid>>>(),
            adminPassword);

        logger.LogInformation("Database ready.");
    }
    catch (Exception ex)
    {
        logger.LogError(ex, "Database initialisation failed.");
    }
}
