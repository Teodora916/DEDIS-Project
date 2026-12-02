# Design patterns identified in LumiSave

## 1. Inversion of Control / Dependency Injection

**Problem.** Controllers and services need collaborators (database access, password
hashing, token generation, later Stripe and email). If they create them with `new`,
they are tied to one implementation and cannot be tested or replaced.

**Solution in LumiSave.** Every class asks for *interfaces* in its constructor and the
ASP.NET Core container supplies the implementation registered in `Program.cs`:

```csharp
builder.Services.AddScoped(typeof(IRepository<>), typeof(GenericRepository<>));
builder.Services.AddScoped<IAuthService, AuthService>();
```

* `AuthController` depends only on `IAuthService`.
* `AuthService` depends on `UserManager<ApplicationUser>` and `IConfiguration`.
* Domain code depends on `IRepository<T>` (Repository pattern); the EF Core
  implementation `GenericRepository<T>` lives in Infrastructure.

**Benefit.** Layers stay independent (NFR-06); the payment provider or the database can
be swapped or mocked in unit tests. **Cost.** Object wiring is less visible in the code.

## 2. Chain of Responsibility (middleware pipeline)

**Problem.** Every request needs the same cross-cutting steps (error handling, CORS,
authentication, authorization) and each step may stop the request.

**Solution in LumiSave.** ASP.NET Core middleware: each handler receives the request
and the `next` delegate, does its work and decides whether to pass the request on.

```
ExceptionMiddleware → CORS → Authentication → Authorization → Controller
```

`ExceptionMiddleware` wraps the rest of the chain in `try/catch` and turns domain
exceptions (`UnauthorizedException` → 401, `ConflictException` → 409,
`ValidationException` → 422) into one JSON error format; `Authorization` stops the
chain with 401/403 before a protected controller runs.

**Benefit.** Each concern is in one place and the order is explicit. **Cost.** Order
matters: a wrong order (e.g. Authorization before Authentication) silently breaks security.

## Also present

* **Observer** – client: React components subscribe to the Zustand `authStore`;
  after login the Navbar re-renders automatically. Server (later phase): Stripe
  notifies the API through webhooks.
* **Strategy** – `IPasswordHasher<TUser>` is a replaceable hashing strategy; the
  calculators will use interchangeable tariff strategies.
* **Data Transfer Object** – `RegisterRequestDto`, `AuthResponseDto` decouple the API
  contract from entities.
