# Design patterns in LumiSave

For each pattern: the problem as it appears in LumiSave, the pattern, and how the code applies it.

## 1. Inversion of Control (Dependency Injection)

**Problem.** `AuthController` needs `AuthService`; `AuthService` needs `UserManager` and a password
hasher; `UserManager` needs a user store, which needs `AppDbContext`, which needs the connection
string. If each class built its collaborators with `new`:

* the controller would have to know how the database is reached, and every controller would repeat it;
* nothing would guarantee that all repositories of one request share one `AppDbContext`;
* `LumiSave.Application` would have to reference `LumiSave.Infrastructure` (breaks the dependency rule);
* `AuthService` could not be unit-tested without a real database;
* Stripe (not available to businesses registered in Serbia) could not be swapped for a local
  gateway without editing the order logic.

**Pattern.** Creation of objects moves out of the classes that use them. A class lists what it needs
as constructor parameters of an *interface* type; a container configured in one place (the
*composition root*) builds the object graph and controls lifetimes.

**In LumiSave.** `backend/LumiSave.API/Program.cs` is the composition root:

```csharp
builder.Services.AddDbContext<AppDbContext>(...);                 // one per HTTP request
builder.Services.AddIdentityCore<ApplicationUser>(...)            // UserManager, IPasswordHasher
    .AddEntityFrameworkStores<AppDbContext>();
builder.Services.AddScoped(typeof(IRepository<>), typeof(GenericRepository<>));
builder.Services.AddScoped<IAuthService, AuthService>();

public AuthController(IAuthService authService) { ... }
public AuthService(UserManager<ApplicationUser> userManager, ...,
                   IPasswordHasher<ApplicationUser> passwordHasher, ...) { ... }
```

Result: the controller knows nothing about Identity or the database; Application does not reference
Infrastructure; tests can inject fakes; replacing Stripe = one new `IStripeService` implementation
and one changed registration. Cost: wiring is not visible where a class is used; a missing
registration shows up only at startup or first use.

## 2. Chain of Responsibility (middleware pipeline)

**Problem.** Every endpoint (about forty once shop and admin are added) needs the same steps before
its own work: allow only the LumiSave client origin, read and verify the JWT, check the role,
validate the body, and turn any error into the same JSON. Repeating this in every action duplicates
code, and one forgotten role check on an admin endpoint is a security hole. Controllers would also
have to map business errors to HTTP status codes.

**Pattern.** A request travels along a chain of handlers; each handler either handles it and stops
the chain, or does its part and passes it on. Handlers can be added or reordered independently.

**In LumiSave.** ASP.NET Core middleware, ordered once in `Program.cs`:

```csharp
app.UseExceptionMiddleware();   // 1. wraps everything after it in try/catch
app.UseCors("ReactApp");        // 2. only the LumiSave client origin
app.UseAuthentication();        // 3. reads and verifies the JWT, sets User
app.UseAuthorization();         // 4. [Authorize] / role policies: 401 or 403
app.MapControllers();           // 5. model validation (400), then the action
```

* `GET /api/auth/me` without a token → anonymous after Authentication → Authorization stops it with 401;
  the controller never runs.
* `POST /api/auth/register` with an existing email → passes all handlers, `AuthService` throws
  `ConflictException`, which travels back up to `ExceptionMiddleware` → 409 JSON.

Cost: order matters – `ExceptionMiddleware` must be first, Authentication before Authorization.

## Also present

* **Repository** – `IRepository<T>` (Domain) implemented by `GenericRepository<T>` (Infrastructure).
* **Strategy** – `IPasswordHasher<TUser>` is a replaceable hashing strategy.
* **Observer** – React components subscribe to the Zustand `authStore`.
* **Data Transfer Object** – `RegisterRequestDto`, `AuthResponseDto`.
