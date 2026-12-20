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
| `LumiSave.Tests` | xUnit tests of the calculation rules, order totals, emails, order workflow, sessions, report periods and settings rules | Application |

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
* **Ending sessions at once** – the access token also carries the account's Identity security stamp. On every
  request the JWT handler loads the user and accepts the token only if the account is active and the stamp is
  unchanged (`SessionClaims`). Deactivating a user or changing their role renews the stamp, so their tokens stop
  working immediately instead of after up to 60 minutes; refresh is refused for inactive accounts.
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

## Shop

```mermaid
flowchart LR
    subgraph Controllers
        PC["Products / Categories"]
        CC["Cart"]
        WC["Wishlist"]
        RC["Reviews"]
        OC["Orders"]
        HC["Webhooks"]
    end
    CC --> CS["CartService"]
    OC --> OS["OrderService"]
    HC --> WS["WebhookService"]
    CS --> T["OrderTotals<br/>(Shop.* settings)"]
    OS --> T
    OS --> ST["IStripeService"]
    WS --> ST
    WS --> UoW["IUnitOfWork<br/>(one DB transaction)"]
    WS --> EM["IEmailService"]
    ST -.-> Stripe["Stripe API"]
    EM -.-> SMTP["SMTP / Mailpit"]
```

* **Catalogue (FR-08).** Read-only queries with filters, sorting and paging; search uses `ILIKE` with the
  user's input escaped. Inactive products and categories are hidden by EF Core query filters everywhere.
* **Cart (FR-09).** Guests keep the cart in the browser (Zustand, persisted) and see prices from
  `POST /api/cart/preview`. At login the browser cart is merged into the server cart once; afterwards every
  change goes to the server and the browser mirrors the returned cart. Prices always come from the
  catalogue, quantities never exceed stock.
* **One price calculation.** `OrderTotals` (pure, unit tested) computes subtotal, delivery and the VAT
  contained in the price from the `Shop.*` settings. The cart page, the checkout and the Stripe session use
  it, so the customer pays exactly what the cart showed.
* **Wishlist and reviews.** A user reviews a product once; a review is a verified purchase when the user has a
  paid order containing the product. Unapproved reviews are hidden by a query filter, also from averages.
* **Checkout and payment (NFR-03, NFR-04).** Checkout stores a `Pending` order with a price
  snapshot per item and opens a Stripe Checkout session for exactly the order total (delivery as a shipping
  rate). The redirect back to `/checkout/success` proves nothing: that page waits until the webhook has
  confirmed the payment. The webhook verifies Stripe's signature (400 otherwise), checks the amount,
  and in one transaction stores the `StripeTransaction`, marks the order `Paid`, takes the items out of
  stock and empties the cart; then it sends the confirmation email. A repeated event is skipped
  (unique `StripeEventId`, and only a `Pending` order can become `Paid`). An expired session cancels its
  order. Any other failure answers 500, so Stripe retries. Sequence:
  [sequence-checkout-payment.md](sequence-checkout-payment.md).
* **Secrets.** Stripe keys and SMTP credentials come from environment variables (`.env`, never committed);
  `StripeService` refuses anything but test-mode keys.

## Administration

```mermaid
flowchart LR
    subgraph Controllers["Controllers/Admin (AdminOnly policy)"]
        D["Dashboard / Reports"]
        P["Products / Categories"]
        O["Orders"]
        U["Users"]
        Pay["Payments"]
        Set["Settings"]
    end
    D --> RS["ReportService"] --> RR["ReportRepository<br/>(aggregates in SQL)"]
    P --> CS["AdminProductService /<br/>AdminCategoryService"]
    O --> OS["AdminOrderService"]
    O --> PS["AdminPaymentService"]
    Pay --> PS
    U --> US["AdminUserService"]
    Set --> SS["SystemSettingService<br/>+ SettingRules"]
    OS --> EM["IEmailService"]
    PS --> EM
    PS --> ST["IStripeService<br/>(refunds)"]
    PS --> UoW["IUnitOfWork"]
    US --> ID["UserManager<br/>(security stamp)"]
    ST -.-> Stripe["Stripe API"]
```

* **One policy.** Every admin controller sits in `Controllers/Admin` with `[Authorize(Policy = "AdminOnly")]`
  (NFR-02); the client hides `/admin` from other roles, but the API is what enforces it.
* **Catalogue (FR-13).** Products are hidden, never deleted, because orders keep pointing at them; the admin
  queries skip the `IsActive` query filters. Slugs are made unique (`-2`, `-3`, …), a duplicate SKU is 409, and stock
  changes are one atomic `UPDATE … WHERE stock + delta >= 0`. A category can be deleted only when it is empty.
* **Orders (FR-14).** The admin moves a paid order forward through Processing, Shipped, Delivered and Completed;
  each step emails the customer. `Paid` (webhook) and `Refunded` (refund) cannot be set by hand (NFR-04).
* **Users (FR-15).** Activate, deactivate and change role; each change renews the security stamp (see
  *Authentication*). The admin cannot lock themselves out and the last active admin is kept.
* **Payments and refunds (FR-16).** Refunds go through Stripe with an idempotency key and are recorded with a
  conditional `UPDATE`, so a repeated request changes nothing; the full refund makes the order `Refunded`, optionally
  returns the items to stock, and the customer gets an email. Sequence: [sequence-refund.md](sequence-refund.md).
* **Reports (FR-17).** Revenue is paid minus refunded; days follow Belgrade time (`ShopTime`), and every day, week
  or month of the range is returned, empty ones as zero (`SalesPeriods`). Grouping and sums for products and
  categories run in the database.
* **Settings (FR-18).** The tariff, CO₂ factor, delivery and VAT are saved together after `SettingRules` checks the
  whole set (zones get dearer, night rate not above day rate, VAT as a fraction); nothing is saved if a rule is
  broken. Services read the settings on every request, so a change applies at once.

## Database schema

The schema is generated by EF Core from the domain classes
(`backend/LumiSave.Infrastructure/Data/Configurations`) and versioned with migrations
(`backend/LumiSave.Infrastructure/Migrations`, applied on start-up).

| Group | Tables |
|-------|--------|
| Identity | `AspNetUsers` (ApplicationUser), `AspNetRoles`, `AspNetUserRoles`, `AspNetUserClaims`, `AspNetUserLogins`, `AspNetUserTokens`, `AspNetRoleClaims` |
| Catalogue | `Categories` (self-referencing parent), `Products` |
| Shopping | `CartItems`, `WishlistItems`, `Reviews` – unique `(UserId, ProductId)` |
| Orders and payments | `Orders`, `OrderItems` (name, SKU and price snapshot), `StripeTransactions` (unique `StripeEventId`; refunded amount and last refund id) |
| Calculators | `LedCalculatorSessions`, `SmartHomeCalculatorSessions` (`InputJson`/`ResultJson` as `jsonb`, nullable `UserId`), `RecommendedProducts` |
| Configuration | `SystemSettings` (unique `Key`) |

All application tables use UUID primary keys and `CreatedAt` / `UpdatedAt` columns.

Detailed layer diagram: [`diagrams/architecture.png`](diagrams/architecture.png).

See also: sequence diagrams for [registration](sequence-register-login.md),
[checkout](sequence-checkout-payment.md) and [refunds](sequence-refund.md),
[design patterns](design-patterns.md), [calculation rules](calculation-rules.md).
