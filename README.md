# LumiSave

Energy-savings calculator and lighting e-shop for households in Serbia.
Project for the course *Data Engineering and Distributed Information Systems* (DEDIS), UP FAMNIT, 2026/2027.

## Stack

| Tier | Technology |
|------|-----------|
| Client | React 19, Vite, TypeScript, Tailwind CSS, TanStack Query, Zustand, i18next (English, Serbian) |
| API | ASP.NET Core Web API on .NET 10, Clean Architecture (Domain, Application, Infrastructure, API) |
| Database | PostgreSQL 18, Entity Framework Core 10 + Npgsql |
| Payments, email | Stripe Checkout (test mode only), SMTP through MailKit (Mailpit locally) |
| Delivery | Docker + Docker Compose |

## Run locally

Requirements: Docker Desktop.

```bash
cp .env.example .env      # defaults work; Stripe keys are needed only for payments
docker compose up --build
```

| Service | URL |
|---------|-----|
| Client | http://localhost:5173 |
| API (Swagger) | http://localhost:5000/swagger |
| Health check | http://localhost:5000/api/health |
| PostgreSQL | localhost:5434 |
| Mailpit (every email the API sends) | http://localhost:8025 |

Without Docker: start PostgreSQL, then `dotnet run --project backend/LumiSave.API` and `cd frontend && npm install && npm run dev`.

## Authentication (sprint 1)

| Endpoint | Description |
|----------|-------------|
| `POST /api/auth/register` | Create a customer account, returns JWT + refresh token |
| `POST /api/auth/login` | Log in with email and password |
| `POST /api/auth/refresh` | Exchange a refresh token for a new pair |
| `POST /api/auth/logout` | Revoke the refresh token (requires JWT) |
| `GET /api/auth/me` | Identity carried by the access token (requires JWT) |

Passwords are hashed in `AuthService` with ASP.NET Core Identity's hasher: PBKDF2-HMAC-SHA512, 220,000 iterations (OWASP),
random 128-bit salt per user, stored together in `AspNetUsers.PasswordHash`.
Development admin account (seeded): `admin@lumisave.rs` / `Admin123!` (`ADMIN_PASSWORD` in `.env` changes it before the
first start). Outside development the password must come from `Seed__AdminPassword`, or the API refuses to start.

Client pages: `/auth/register`, `/auth/login`, `/account` (protected).

## Calculators (sprint 2)

| Endpoint | Description |
|----------|-------------|
| `GET /api/calculator/tariff` | EPS price list and CO₂ factor in force (from `SystemSettings`) |
| `POST /api/calculator/led` | LED savings, anonymous, nothing stored (FR-01) |
| `POST /api/calculator/smarthome` | Smart-home savings and Smart Home Score, anonymous (FR-02) |
| `POST /api/calculator/sessions/{led\|smarthome}` | Calculate and save to the user's account (requires JWT, FR-06) |
| `GET /api/calculator/sessions/{led\|smarthome}` | The user's saved calculations, newest first |
| `GET /api/calculator/sessions/{led\|smarthome}/{id}` | A saved calculation: stored input and stored result |
| `DELETE /api/calculator/sessions/{led\|smarthome}/{id}` | Delete a saved calculation |

Savings are the difference between two simulated EPS bills (block tariff, green/blue/red zone), so they depend
on the household's total consumption. EPS prices are settings the admin can change (FR-18).
The rules and default prices are in [docs/calculation-rules.md](docs/calculation-rules.md).

Client pages: `/calculator/led`, `/calculator/smarthome`. Logged-in users can save a calculation and download it
as a PDF report (FR-07); saved calculations are listed on `/account`, where they can be reopened or deleted.

## Shop (sprint 3)

| Endpoint | Description |
|----------|-------------|
| `GET /api/products` | Catalogue: search, category, price, type, protocol, in stock, sorting, paging (FR-08) |
| `GET /api/products/{id}`, `GET /api/products/slug/{slug}` | Product detail |
| `GET /api/categories`, `GET /api/categories/{slug}` | Active categories with product counts |
| `GET/DELETE /api/cart`, `POST /api/cart/items`, `PUT/DELETE /api/cart/items/{productId}` | Server cart of the logged-in user (FR-09) |
| `POST /api/cart/merge` | Adds the guest cart from the browser after login, clamped to stock |
| `POST /api/cart/preview` | Prices a guest cart without storing it (anonymous) |
| `GET /api/wishlist`, `POST /api/wishlist/items`, `DELETE /api/wishlist/items/{productId}` | Wishlist (JWT) |
| `GET /api/products/{id}/reviews` | Reviews with average and distribution (public; with a JWT also the caller's own review) |
| `POST /api/products/{id}/reviews`, `DELETE …/reviews/{reviewId}` | Write one review per product, delete your own (admin: any) |
| `POST /api/orders/checkout` | Pending order from the cart + Stripe Checkout session; returns the payment page URL |
| `GET /api/orders`, `GET /api/orders/{id}` | The user's orders and one order with its payment |
| `POST /api/webhooks/stripe` | Stripe webhook; the only place where an order becomes `Paid` (NFR-04) |

Prices include 20 % VAT; delivery costs 490 RSD and is free from 5,000 RSD. All three are settings
(`Shop.*` in `SystemSettings`), and the cart, the checkout and Stripe use the same calculation
([docs/calculation-rules.md](docs/calculation-rules.md#shop-totals)). After a verified payment the webhook
records the `StripeTransaction`, takes the items out of stock, empties the cart and emails a confirmation. The flow is drawn in [docs/sequence-checkout-payment.md](docs/sequence-checkout-payment.md).

Client pages: `/shop`, `/shop/:slug` (with reviews), `/cart`, `/wishlist`, `/checkout`, `/checkout/success`,
`/orders`, `/orders/:id`.

### Paying in test mode

Only Stripe **test** keys are accepted (`sk_test_…`); no real money is involved.

1. Put `STRIPE_SECRET_KEY` (Stripe dashboard → test mode → API keys) in `.env`.
2. Stripe cannot reach localhost, so the `stripe-cli` Compose service forwards the webhooks to the API
   (`docker compose up` starts it). Copy the `whsec_…` secret it prints to `STRIPE_WEBHOOK_SECRET` in `.env`;
   the secret depends only on the Stripe account, so this is needed once:
   ```bash
   docker compose logs stripe-cli | grep whsec_
   ```
   Without Docker, run the [Stripe CLI](https://docs.stripe.com/stripe-cli) on the host instead:
   `stripe listen --forward-to localhost:5000/api/webhooks/stripe`.
3. `docker compose up -d api` to reload the variables, then pay with card `4242 4242 4242 4242`, any future
   expiry date and any CVC. The confirmation email appears in Mailpit (http://localhost:8025).
4. If an order stays `Pending` after a successful payment, the webhook was missed (for example the forwarder was
   down). Send it again: `docker compose exec stripe-cli stripe events resend <evt_id>` (the id is in the
   dashboard under Developers → Events).

## Administration (sprint 4)

Every endpoint below requires a JWT with the `ADMIN` role (`AdminOnly` policy, NFR-02): anonymous calls get 401,
customers 403. The admin panel is at `/admin` and is shown only to admins.

| Endpoint | Description |
|----------|-------------|
| `GET /api/admin/dashboard` | Last 30 days: revenue, paid orders, average order, orders to ship, daily revenue, newest orders, low stock |
| `GET/POST /api/admin/products`, `GET/PUT /api/admin/products/{id}` | Products with hidden ones, create and edit (FR-13) |
| `PATCH /api/admin/products/{id}/active`, `PATCH …/{id}/stock` | Hide or show a product (never deleted), add to or take from stock |
| `GET/POST /api/admin/categories`, `PUT/DELETE /api/admin/categories/{id}` | Categories with product counts; only an empty one can be deleted |
| `GET /api/admin/orders`, `GET /api/admin/orders/{id}` | All orders with search, status and date filters, one order with customer and payment (FR-14) |
| `PATCH /api/admin/orders/{id}/status` | Next fulfilment step (Processing, Shipped, Delivered, Completed); the customer gets an email |
| `GET /api/admin/users`, `PATCH /api/admin/users/{id}/active`, `PATCH …/{id}/role` | Accounts, activate/deactivate, Customer/Admin role (FR-15) |
| `POST /api/admin/orders/{id}/refund` | Full or partial refund through Stripe, optional restock, email to the customer (FR-16) |
| `GET /api/admin/payments` | Payments with state, search and date filters and gross/refunded/net totals |
| `GET /api/admin/reports/sales` | Revenue per day/week/month, best-selling products, sales by category (FR-17) |
| `GET/PUT /api/admin/settings` | EPS tariff, CO₂ factor, delivery and VAT, saved together after a rules check (FR-18) |

Rules worth knowing:

* `Paid` comes only from the verified Stripe webhook and `Refunded` only from a refund; the admin moves a paid
  order forward through the fulfilment steps and never back (NFR-04).
* Deactivating a user or changing their role ends their sessions at once: the access token carries the
  account's security stamp, which these changes renew, and refresh tokens of inactive users are refused.
  An admin cannot deactivate or demote themselves, and the last active admin stays.
* A refund sends Stripe an idempotency key and is recorded with one conditional update, so a double click or a
  retry refunds once. When nothing is left to refund, the order becomes `Refunded`.
* Reports and the dashboard count days in Belgrade time and deduct refunds from revenue.
* Settings apply at once to new calculations and carts; saved calculations keep their stored results.

Client pages: `/admin` (dashboard), `/admin/orders`, `/admin/orders/:id`, `/admin/payments`, `/admin/reports`,
`/admin/products`, `/admin/products/new`, `/admin/products/:id`, `/admin/categories`, `/admin/users`,
`/admin/settings`. The refund flow is drawn in [docs/sequence-refund.md](docs/sequence-refund.md).

## Tests

```bash
dotnet test backend/LumiSave.sln
```

`LumiSave.Tests` (xUnit) checks the EPS bill against sample bills for all three zones (single and dual tariff),
both calculators, order totals (VAT included, delivery threshold), the RSD amounts sent to Stripe, the emails
(content and HTML encoding), the order workflow, session invalidation, the product form rules, report periods in
Belgrade time and the rules for the admin's tariff settings.

## Database

The schema is versioned with EF Core migrations (`backend/LumiSave.Infrastructure/Migrations`). On start the API
applies the ones that are missing, then seeds roles, the admin account, categories, products and settings
(missing settings are added, so a new parameter reaches an existing database).

After a change to an entity, add a migration (requires the .NET 10 SDK and `dotnet tool install --global dotnet-ef`):

```bash
cd backend
Jwt__Key=design-time-only-key-0123456789abcdef \
ConnectionStrings__Default="Host=localhost;Port=5434;Database=lumisave_dev;Username=lumisave;Password=lumisave123" \
dotnet ef migrations add <Name> --project LumiSave.Infrastructure --startup-project LumiSave.API
```

A database created before the migrations existed (by `EnsureCreated`) cannot be migrated: the API logs
"The database was created without migrations". Recreate it with `docker compose down -v && docker compose up`.

Running the API outside Docker needs a JWT key:
`dotnet user-secrets set "Jwt:Key" "<at least 32 characters>" --project backend/LumiSave.API`

## Documentation

* [Architecture](docs/architecture.md)
* [Calculation rules](docs/calculation-rules.md)
* [Sequence diagram: registration](docs/sequence-register-login.md)
* [Sequence diagram: checkout and payment](docs/sequence-checkout-payment.md)
* [Sequence diagram: refund](docs/sequence-refund.md)
* [Design patterns](docs/design-patterns.md)

## Repository layout

```
backend/    .NET solution: LumiSave.Domain, .Application, .Infrastructure, .API, .Tests
frontend/   React + Vite single-page application
docs/       Architecture notes and diagrams
```
