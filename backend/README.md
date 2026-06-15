# Autonexis Backend

Go backend foundation for the basic functional version of Autonexis.

The current implementation provides:

- environment-based configuration;
- PostgreSQL connection pooling through `database/sql` and the pgx driver;
- structured JSON logging;
- graceful HTTP server startup and shutdown;
- liveness and readiness endpoints;
- read-only API v1 endpoints for vehicles and devices.

Authentication, write operations, telemetry APIs, MQTT consumption, and other business functions are intentionally not implemented yet.

## Requirements

- Go 1.24 or newer;
- Docker Desktop with Docker Compose;
- the PostgreSQL container configured in the repository root `docker-compose.yml`.

PostgreSQL and Mosquitto do not need to be installed directly on Windows.

## Environment variables

The backend reads configuration directly from process environment variables. It does not automatically load `.env` files.

| Variable | Local default | Description |
|---|---|---|
| `APP_ENV` | `local` | Application environment used in logs |
| `HTTP_HOST` | `0.0.0.0` | HTTP server bind address |
| `HTTP_PORT` | `8080` | HTTP server port |
| `POSTGRES_HOST` | `localhost` | PostgreSQL host |
| `POSTGRES_PORT` | `5432` | PostgreSQL port |
| `POSTGRES_DB` | `vehicle_monitoring` | Database name |
| `POSTGRES_USER` | `vehicle_monitoring` | Database user |
| `POSTGRES_PASSWORD` | `change_me` | Database password for local development |
| `POSTGRES_SSLMODE` | `disable` | PostgreSQL SSL mode |

The default password is intended only for local development. Set secure credentials in non-local environments.

## Start PostgreSQL

From the repository root, start the existing PostgreSQL service:

```powershell
docker-compose --env-file .env.example up -d postgres
```

The Compose configuration publishes PostgreSQL on `localhost:5432`. The backend's local defaults match the database name, user, and password from `.env.example`.

The initial database migration must already be applied to the PostgreSQL database. Migration execution is intentionally outside the current backend foundation.

## Run locally

From the `backend` directory:

```powershell
go mod download
go run ./cmd/server
```

To override configuration for the current PowerShell session:

```powershell
$env:HTTP_PORT = "8081"
$env:POSTGRES_HOST = "localhost"
$env:POSTGRES_SSLMODE = "disable"
go run ./cmd/server
```

Stop the process with `Ctrl+C`. The server will stop accepting new requests and wait briefly for active requests to complete.

## Health endpoints

### Liveness

```http
GET /health
```

Checks whether the backend process is running:

```powershell
Invoke-RestMethod http://localhost:8080/health
```

Expected response:

```json
{
  "status": "ok",
  "service": "autonexis-backend"
}
```

### Readiness

```http
GET /ready
```

Checks whether PostgreSQL is available through `PingContext`:

```powershell
Invoke-RestMethod http://localhost:8080/ready
```

Ready response with HTTP status `200`:

```json
{
  "status": "ready",
  "database": "ok"
}
```

If PostgreSQL is unavailable, the endpoint returns HTTP status `503`:

```json
{
  "status": "not_ready",
  "database": "unavailable"
}
```

## API v1

The current API reads data from the existing `vehicles` and `devices` PostgreSQL tables.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/vehicles` | List all vehicles |
| `GET` | `/api/v1/vehicles/{id}` | Get one vehicle by UUID |
| `GET` | `/api/v1/devices` | List all devices |
| `GET` | `/api/v1/devices/{id}` | Get one device by UUID |

List vehicles:

```powershell
Invoke-RestMethod http://localhost:8080/api/v1/vehicles
```

Get a vehicle by ID:

```powershell
$vehicleId = "11111111-1111-1111-1111-111111111111"
Invoke-RestMethod "http://localhost:8080/api/v1/vehicles/$vehicleId"
```

List devices:

```powershell
Invoke-RestMethod http://localhost:8080/api/v1/devices
```

Get a device by ID:

```powershell
$deviceId = "22222222-2222-2222-2222-222222222222"
Invoke-RestMethod "http://localhost:8080/api/v1/devices/$deviceId"
```

List endpoints return an empty JSON array when the corresponding table has no rows. Detail endpoints return HTTP status `404` for an invalid or unknown UUID. Unexpected database errors are logged internally and returned as HTTP status `500` with a generic JSON error.

## Tests

Run backend tests from the `backend` directory:

```powershell
go test ./...
```

The current tests cover configuration, liveness, readiness, and vehicle/device handler responses.
