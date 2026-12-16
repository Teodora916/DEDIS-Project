# LumiSave – general architecture

LumiSave is a three-tier distributed system. Each tier runs on its own host and
they communicate only over HTTPS with JSON.

```mermaid
flowchart LR
    subgraph Client["Browser (Vercel CDN)"]
        SPA["React 19 SPA<br/>Vite, TypeScript, Zustand"]
    end
    subgraph API["ASP.NET Core API (Render, Docker)"]
        C["Controllers + Middleware"] --> S["Application services"]
        S --> R["Repositories / EF Core"]
    end
    DB[("PostgreSQL<br/>(Neon)")]
    Stripe["Stripe<br/>(hosted checkout, webhooks)"]
    SMTP["SMTP server"]

    SPA -- "REST / JSON + JWT" --> C
    R -- "SQL (Npgsql)" --> DB
    S -- "HTTPS" --> Stripe
    Stripe -- "signed webhook" --> C
    S -- "SMTP" --> SMTP
```

## Backend layers (Clean Architecture)

| Project | Responsibility | Depends on |
|---------|---------------|-----------|
| `LumiSave.Domain` | Entities, enums, domain exceptions, repository interfaces | – |
| `LumiSave.Application` | Use cases (services), DTOs, validation | Domain |
| `LumiSave.Infrastructure` | EF Core `AppDbContext`, entity configurations, repositories, seed data, external clients | Application, Domain |
| `LumiSave.API` | Controllers, middleware, authentication, OpenAPI, dependency-injection wiring | all |
| `LumiSave.Tests` | xUnit tests of the calculation rules | Application |

Dependencies point inward: business rules never reference ASP.NET Core
controllers or a concrete database.

## Request pipeline

Every HTTP request passes through the same chain of middleware before it reaches
a controller:

`ExceptionMiddleware → CORS → Authentication (JWT) → Authorization (roles) → Controller`

## Authentication

* **Registration** – `POST /api/auth/register`. FluentValidation checks the DTO (8–128 characters,
  lower- and upper-case letter, digit, special character). `AuthService` first checks that the
  email is free (otherwise `ConflictException` → 409), then hashes the password itself with
  `IPasswordHasher`: random **128-bit salt**, **PBKDF2-HMAC-SHA512, 220,000 iterations**
  (OWASP Password Storage Cheat Sheet minimum for this function). Only the hash is passed to
  `UserManager`, the EF Core store and the database; the raw password is never logged or stored.
  Salt, iteration count and key are stored together in `AspNetUsers.PasswordHash`.
* **Login** – `POST /api/auth/login`. Identity reads the salt back from `PasswordHash`, re-derives
  the key and compares in constant time; older hashes are upgraded on the next login. Five failed
  attempts lock the account for five minutes.
* **Tokens** – JWT access token (HMAC-SHA256, 60 minutes, claims: user id, email, name, role) and a
  random 512-bit refresh token (7 days); only the SHA-256 hash of the refresh token is stored.
* **Logout** – `POST /api/auth/logout` clears the stored refresh token.
* **Protected test endpoint** – `GET /api/auth/me` returns the identity in the token.

Roles: `CUSTOMER` (given at registration) and `ADMIN` (seeded: `admin@lumisave.rs`, development only).

## Calculators

```mermaid
flowchart LR
    Ctrl["CalculatorController"] --> Svc["LedCalculatorService /<br/>SmartHomeCalculatorService"]
    Svc --> Settings["SystemSettingService<br/>(EPS tariff, CO₂ factor)"]
    Svc --> Calc["LedSavingsCalculator /<br/>SmartHomeSavingsCalculator"]
    Calc --> Eps["EpsBillCalculator"]
    Svc --> Products["ProductRepository<br/>(recommendations)"]
    Svc --> Sessions["Session repositories"]
    Settings --> DB[("SystemSettings")]
    Sessions --> DB2[("…CalculatorSessions,<br/>RecommendedProducts")]
```

* **Pure calculation core.** `Application/Calculation` holds static, side-effect-free classes: the EPS bill
  (`EpsBillCalculator`), both calculators and the shared payback/projection maths. They take the tariff as a
  parameter, so the unit tests in `LumiSave.Tests` run without a database. Rules: [calculation-rules.md](calculation-rules.md).
* **Tariff as data (FR-18).** The services read zone limits, rates, fixed charges and the CO₂ factor from
  `SystemSettings` through `SystemSettingService`; `DataSeeder` adds missing keys on start-up.
* **Anonymous calculation, explicit saving.** `POST /api/calculator/{led|smarthome}` calculates and stores
  nothing. `POST /api/calculator/sessions/{type}` (JWT) stores the request in `InputJson`, the whole result in
  `ResultJson` (`jsonb`) and the recommended products in `RecommendedProducts` with a reason code and order.
  Reopening returns the stored input and result, so an old calculation does not change when the admin
  changes the tariff; only product data (price, stock) is read fresh. Another user's session returns 404.
* **Client.** The calculator pages keep the form in a persisted Zustand store (one billing block shared by both
  calculators), call the API through TanStack Query and render results, the EPS bill before and after, and a
  10-year projection. The PDF report (FR-07) is created in the browser (`html2canvas` + `jsPDF`) from an
  off-screen report component, only for logged-in users.

## Database schema

The schema is generated by EF Core from the domain classes
(`backend/LumiSave.Infrastructure/Data/Configurations`).

| Group | Tables |
|-------|--------|
| Identity | `AspNetUsers` (ApplicationUser), `AspNetRoles`, `AspNetUserRoles`, `AspNetUserClaims`, `AspNetUserLogins`, `AspNetUserTokens`, `AspNetRoleClaims` |
| Catalogue | `Categories` (self-referencing parent), `Products` |
| Shopping | `CartItems`, `WishlistItems`, `Reviews` – unique `(UserId, ProductId)` |
| Orders and payments | `Orders`, `OrderItems` (name, SKU and price snapshot), `StripeTransactions` (unique `StripeEventId`) |
| Calculators | `LedCalculatorSessions`, `SmartHomeCalculatorSessions` (`InputJson`/`ResultJson` as `jsonb`, nullable `UserId`), `RecommendedProducts` |
| Configuration | `SystemSettings` (unique `Key`) |

All application tables use UUID primary keys and `CreatedAt` / `UpdatedAt` columns.

Detailed layer diagram: [`diagrams/architecture.png`](diagrams/architecture.png).

See also: [sequence diagram](sequence-register-login.md),
[design patterns](design-patterns.md), [calculation rules](calculation-rules.md).
