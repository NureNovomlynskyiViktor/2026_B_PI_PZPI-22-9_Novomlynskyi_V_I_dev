# Autonexis Web Dashboard

React + TypeScript + Vite dashboard for the basic functional version of Autonexis.

The dashboard supports:

- user registration and login;
- storing the JWT access token in `localStorage` for local demonstration;
- loading the current authenticated user;
- listing current-user vehicles;
- creating a vehicle;
- selecting a vehicle;
- loading current vehicle status;
- listing devices assigned to the selected vehicle;
- creating a device for the selected vehicle;
- manual refresh;
- automatic selected-vehicle status refresh every 5 seconds.

Charts, complex state management, frontend routing, and mobile UI are intentionally not included yet.

## Requirements

- Node.js 22 or compatible current LTS;
- running Autonexis backend on `http://localhost:8080`;
- PostgreSQL and Mosquitto through the repository Docker Compose setup.

## Configuration

The API base URL is configured through Vite environment variables.

Create a local `.env` file only if you need to override the default:

```powershell
Copy-Item .env.example .env
```

Default:

```text
VITE_API_BASE_URL=http://localhost:8080
```

Local `.env` files should not be committed.

## Install

From the `web` directory:

```powershell
npm install
```

## Run

Start the backend first. Then run:

```powershell
npm run dev
```

Open:

```text
http://localhost:5173
```

The backend must allow the frontend origin. The repository root `.env.example` includes:

```text
CORS_ALLOWED_ORIGINS=http://localhost:5173
```

## Build

```powershell
npm run build
```

## Demo Flow

1. Start Docker services from the repository root.
2. Apply backend migrations and optional development seed if needed.
3. Start the backend from `backend`.
4. Start the web dashboard from `web`.
5. Register a new user or login.
6. Create a vehicle.
7. Select the vehicle.
8. Create a device for the selected vehicle.
9. Verify that:
   - current user email and role are shown;
   - the created vehicle appears in the vehicle list;
   - the created device appears in the assigned devices table;
   - current vehicle status loads;
   - manual refresh works;
   - selected vehicle status refreshes automatically.

Telemetry for a created device can be sent through the backend REST ingestion endpoint or MQTT.

MQTT topic format:

```text
autonexis/devices/{device_uid}/telemetry
```

Example:

```text
autonexis/devices/esp32-user-001/telemetry
```
