# LumiSave

Energy-savings calculator and lighting e-shop for households in Serbia.
Project for the course *Data Engineering and Distributed Information Systems* (DEDIS), UP FAMNIT, 2026/2027.

## Stack

| Tier | Technology |
|------|-----------|
| Client | React 19, Vite, TypeScript, Tailwind CSS, TanStack Query, Zustand, i18next (English, Serbian) |
| API | ASP.NET Core Web API on .NET 10, Clean Architecture (Domain, Application, Infrastructure, API) |
| Database | PostgreSQL 18, Entity Framework Core 10 + Npgsql |
| Delivery | Docker + Docker Compose |

## Run locally

Requirements: Docker Desktop.

```bash
cp .env.example .env      # optional, defaults work for local development
docker compose up --build
```

| Service | URL |
|---------|-----|
| Client | http://localhost:5173 |
| API (Swagger) | http://localhost:5000/swagger |
| Health check | http://localhost:5000/api/health |
| PostgreSQL | localhost:5434 |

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
Development admin account (seeded): `admin@lumisave.rs` / `Admin123!`.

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

## Tests

```bash
dotnet test backend/LumiSave.sln
```

`LumiSave.Tests` (xUnit) checks the EPS bill against sample bills for all three zones (single and dual tariff)
and both calculators.

## Database

On first start the API creates the schema from the EF Core model and seeds roles,
the admin account, categories, products and settings.
To switch to versioned migrations (requires the .NET 10 SDK):

```bash
dotnet tool install --global dotnet-ef
cd backend
dotnet ef migrations add InitialCreate --project LumiSave.Infrastructure --startup-project LumiSave.API
docker compose down -v   # drop the database created without migrations
docker compose up
```

Running the API outside Docker needs a JWT key:
`dotnet user-secrets set "Jwt:Key" "<at least 32 characters>" --project backend/LumiSave.API`

## Documentation

* [Architecture](docs/architecture.md)
* [Calculation rules](docs/calculation-rules.md)
* [Sequence diagram: registration](docs/sequence-register-login.md)
* [Design patterns](docs/design-patterns.md)

## Repository layout

```
backend/    .NET solution: LumiSave.Domain, .Application, .Infrastructure, .API, .Tests
frontend/   React + Vite single-page application
docs/       Architecture notes and diagrams
```
