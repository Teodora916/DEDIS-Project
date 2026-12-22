# Production image of the API (Render). Local development uses Dockerfile.dev with dotnet watch.
# Build from the backend folder: docker build -t lumisave-api backend

# ─── Build ───
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Restore first, from the project files only, so the package layer is cached until a csproj changes
COPY LumiSave.Domain/LumiSave.Domain.csproj LumiSave.Domain/
COPY LumiSave.Application/LumiSave.Application.csproj LumiSave.Application/
COPY LumiSave.Infrastructure/LumiSave.Infrastructure.csproj LumiSave.Infrastructure/
COPY LumiSave.API/LumiSave.API.csproj LumiSave.API/
RUN dotnet restore LumiSave.API/LumiSave.API.csproj

COPY LumiSave.Domain/ LumiSave.Domain/
COPY LumiSave.Application/ LumiSave.Application/
COPY LumiSave.Infrastructure/ LumiSave.Infrastructure/
COPY LumiSave.API/ LumiSave.API/
RUN dotnet publish LumiSave.API/LumiSave.API.csproj -c Release -o /app --no-restore /p:UseAppHost=false

# ─── Runtime ───
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
# Npgsql probes GSS encryption on connect; without this library .NET logs a libgssapi_krb5 load error
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgssapi-krb5-2 \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /app .

ENV ASPNETCORE_ENVIRONMENT=Production
# The image's built-in non-root user
USER $APP_UID
EXPOSE 8080

# Render passes the port to listen on in PORT; 8080 everywhere else
CMD ["sh", "-c", "ASPNETCORE_HTTP_PORTS=${PORT:-8080} exec dotnet LumiSave.API.dll"]
