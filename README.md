# LumiSave

Energy-savings calculator and lighting e-shop for households in Serbia.
Project for the course *Data Engineering and Distributed Information Systems* (DEDIS), UP FAMNIT, 2026/2027.

## Stack

| Tier | Technology |
|------|-----------|
| Client | React 19, Vite, TypeScript, Tailwind CSS |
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

## Repository layout

```
backend/    .NET solution: LumiSave.Domain, .Application, .Infrastructure, .API
frontend/   React + Vite single-page application
docs/       Architecture notes and diagrams
```
