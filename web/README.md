# Autonexis Web Dashboard

React + TypeScript + Vite dashboard for the basic functional version of Autonexis.

The dashboard supports:

- user registration and login;
- authenticated account sign-in-method status with optional Google account linking;
- storing the JWT access token in `localStorage` for local demonstration;
- loading the current authenticated user;
- role-aware workspace rendering for `vehicle_owner`, `technical_specialist`, and `administrator`;
- listing current-user vehicles;
- creating a vehicle;
- selecting a vehicle;
- loading current vehicle status;
- loading protected telemetry history for the selected vehicle;
- loading protected active alerts for the selected vehicle;
- loading read-only threshold rules for the selected vehicle;
- listing and assigning technical specialists for the selected vehicle;
- listing devices assigned to the selected vehicle;
- creating a device for the selected vehicle;
- sending randomized demo telemetry for a selected device;
- showing telemetry history in a compact table with lightweight trend cards;
- resolving active alerts from the dashboard;
- viewing technical monitoring thresholds without editing them;
- showing the owner specialist assignment panel with a note that final assignment management belongs to administrators;
- specialist view for assigned vehicles, status, and read-only thresholds;
- administrator workspace for listing vehicles, listing technical specialists, assigning specialists to vehicles, removing assignments, editing specialist competencies, and viewing advisory specialist recommendations;
- administrator vehicle onboarding with a one-time activation code and QR code;
- manual refresh;
- automatic selected-vehicle status refresh every 5 seconds.

Charts, complex state management, full administrator management, specialist threshold editing, automatic assignments, AI/ML recommendations, and mobile UI are intentionally not included yet.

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

Optional Google Sign-In configuration for local development:

```env
VITE_GOOGLE_CLIENT_ID=your-web-client-id.apps.googleusercontent.com
```

`VITE_GOOGLE_CLIENT_ID` is a public OAuth client identifier, not a secret. Do not put a Google client secret in the Web application. Store the real local value in `.env.local`, restart Vite after changing it, and configure the backend separately with Google auth enabled and the same client ID in its allowed audience list.

Local `.env` files should not be committed.
Optional owner mobile onboarding configuration:

```env
VITE_ANDROID_APK_URL=https://example.com/autonexis-demo.apk
VITE_ENABLE_OWNER_WEB_DASHBOARD=true
```

`VITE_ANDROID_APK_URL` enables the authenticated owner onboarding page to render a QR code and `Download APK` link for a demo Android APK distribution channel. Do not commit APK files to the repository.

By default, authenticated `vehicle_owner` users see the mobile onboarding page because the Android app is the owner workspace. Set `VITE_ENABLE_OWNER_WEB_DASHBOARD=true` only for development/demo troubleshooting when the previous owner web dashboard is needed.

## Account Sign-In Methods

Authenticated users can open `Account / Sign-in methods` from the owner,
technical specialist, or administrator dashboard header. The panel shows whether
password sign-in is enabled and whether a Google account is already connected.

Google linking requires an existing authenticated Autonexis account and the same
Google Web Client ID configuration used by public Google Sign-In. Users must
connect a Google account that uses the same email address as the current
Autonexis account. Linking adds another sign-in method only: it does not replace
the current JWT, change the account role, change account data, or sign the user
out of the current dashboard.

Unlinking Google, creating a password for Google-only accounts, password reset,
and password change are intentionally unsupported in this Web step.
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

Development-only seeded accounts:

| Email | Role | Password |
|---|---|---|
| `owner@example.com` | `vehicle_owner` | `DemoPass123!` |
| `specialist@example.com` | `technical_specialist` | `DemoPass123!` |
| `specialist.engine@example.com` | `technical_specialist` | `DemoPass123!` |
| `specialist.electrical@example.com` | `technical_specialist` | `DemoPass123!` |
| `admin@example.com` | `administrator` | `DemoPass123!` |

These accounts are only for local demonstration. Do not reuse the seeded password outside development.

1. Start Docker services from the repository root.
2. Apply backend migrations and `backend/seeds/dev_seed.sql`.
3. Start the backend from `backend`.
4. Start the web dashboard from `web`.
5. Login as `admin@example.com`.
6. Verify vehicles, technical specialists, competency checkboxes, assigned specialists, and recommended specialists.
7. Confirm `specialist.engine@example.com` ranks highly for the seeded engine temperature and vibration alerts.
8. Login as `specialist@example.com`.
9. Verify the assigned demo vehicle, current status, and read-only thresholds.
10. Login as `owner@example.com`.
11. Verify the owner demo dashboard.

Owner dashboard interaction flow:

1. Login as a vehicle owner.
2. Create a vehicle.
3. Select the vehicle.
4. Create a device for the selected vehicle.
5. Select a device for the vehicle.
6. Click `Randomize telemetry` if different values are needed.
7. Click `Send demo telemetry`.
8. Verify that:
   - current user email and role are shown;
   - the created vehicle appears in the vehicle list;
   - the created device appears in the assigned devices table;
   - current vehicle status loads;
   - latest telemetry values update after demo telemetry is sent;
   - telemetry history table receives the new records;
   - active alerts remain visible;
   - active alerts can be resolved with the `Resolve` button;
   - monitoring thresholds are visible as read-only technical limits;
   - assigned technical specialists can be listed in the owner demonstration panel;
   - manual refresh works;
   - selected vehicle status refreshes automatically.

Role-aware behavior:

- `vehicle_owner` sees the existing owner dashboard. The web dashboard remains useful for bachelor project demonstration, while the final product direction keeps the mobile app as the primary owner client. The owner specialists panel now notes that administrator-managed assignment is the final system direction.
- `technical_specialist` sees the specialist workspace with assigned vehicles, selected vehicle status, and read-only thresholds.
- `administrator` sees an administration workspace for assigning technical specialists to vehicles, maintaining positive specialist competency profiles, and reviewing rule-based recommended specialists. Broader user/role management and threshold editing are planned later.

The dashboard sends demo telemetry through the backend REST ingestion endpoint:

```http
POST /api/v1/devices/{device_uid}/telemetry
```

The request body omits `measured_at`, so the backend uses the current server time:

```json
{
  "engine_temperature": 96.5,
  "battery_voltage": 13.6,
  "vibration_level": 2.1,
  "rpm": 2600,
  "speed": 72,
  "fuel_level": 63.5
}
```

After a successful request, the dashboard shows a success message and reloads the selected vehicle status, latest telemetry, active alerts, and device metadata.

Telemetry history is loaded through the protected current-user endpoint:

```http
GET /api/v1/me/vehicles/{vehicle_id}/telemetry?limit=50
```

The dashboard sends the JWT access token as a Bearer token and only displays telemetry for vehicles owned by the logged-in user. Sending demo telemetry several times should add new rows at the top of the history table.

Active alerts are loaded through the protected current-user endpoint:

```http
GET /api/v1/me/vehicles/{vehicle_id}/alerts/active
```

The `Resolve` button calls:

```http
PATCH /api/v1/me/alerts/{alert_id}/resolve
```

After an alert is resolved, the dashboard reloads the selected vehicle status, active alerts, and telemetry history. Resolved alerts no longer appear in the active alerts panel.

Thresholds are loaded through:

```http
GET /api/v1/me/vehicles/{vehicle_id}/thresholds
```

The dashboard presents thresholds as technical monitoring limits for warning and critical alert evaluation. Vehicle owners cannot edit these values in this basic functional version. Threshold editing is planned later for technical specialists and administrators.

Technical specialists are managed through owner-protected endpoints:

```http
GET /api/v1/me/vehicles/{vehicle_id}/specialists
POST /api/v1/me/vehicles/{vehicle_id}/specialists
DELETE /api/v1/me/vehicles/{vehicle_id}/specialists/{specialist_id}
```

The owner dashboard keeps this panel for the current demonstration flow, but the final product direction moves specialist assignment to the administrator web workspace. The assigned user must already exist with the `technical_specialist` role.

Specialist dashboard endpoints:

```http
GET /api/v1/specialist/vehicles
GET /api/v1/specialist/vehicles/{vehicle_id}/status
GET /api/v1/specialist/vehicles/{vehicle_id}/thresholds
```

The specialist workspace does not expose owner-only actions such as vehicle creation, device creation, demo telemetry sending, alert resolution, or specialist assignment.

Administrator dashboard endpoints:

```http
GET /api/v1/admin/vehicles
POST /api/v1/admin/vehicle-activations
GET /api/v1/admin/specialists
GET /api/v1/admin/specialists/{specialist_id}/competencies
PUT /api/v1/admin/specialists/{specialist_id}/competencies
GET /api/v1/admin/vehicles/{vehicle_id}/specialists
GET /api/v1/admin/vehicles/{vehicle_id}/recommended-specialists
POST /api/v1/admin/vehicles/{vehicle_id}/specialists
DELETE /api/v1/admin/vehicles/{vehicle_id}/specialists/{specialist_id}
```

The administrator workspace shows all vehicles, active technical specialists, assignments for the selected vehicle, rule-based recommended specialists, and competency checkboxes for a selected specialist. Competencies are positive strong sides such as engine diagnostics, vibration analysis, fuel system, and IoT device setup.

Vehicle onboarding uses `POST /api/v1/admin/vehicle-activations`. A successful response displays the one-time plaintext activation code and a QR code only in the result panel. The QR payload format is:

```text
autonexis://vehicle-activation?code={ACTIVATION_CODE}
```

Example:

```text
autonexis://vehicle-activation?code=RNF6-CQSD
```

The QR contains the same sensitive one-time activation credential as the plaintext code. The web dashboard does not store the plaintext code, activation URI, or QR image in local storage; after refresh, they cannot be recovered from the page. Owners can still enter the code manually in the Android app. QR scanning only extracts the code; the final vehicle claim still uses the authenticated owner endpoint:

```http
POST /api/v1/me/vehicle-activations/claim
```

To test the assignment workflow:

1. Register or login as an administrator.
2. Ensure at least one user has the `technical_specialist` role.
3. Select a vehicle.
4. Select a specialist from the dropdown.
5. Click `Assign specialist`.
6. Verify the specialist appears in the assigned specialists table.
7. Click `Remove` to delete the assignment.
8. Login as the specialist and verify the vehicle appears in the specialist workspace after assignment.

To test the competency workflow:

1. Login as an administrator.
2. Select a technical specialist in the `Specialist competencies` panel.
3. Check competencies such as `Engine diagnostics` and `Vibration analysis`.
4. Click `Save competencies`.
5. Refresh the dashboard and verify the selected competencies remain checked.

To test the recommendation workflow:

1. Login as an administrator.
2. Select a vehicle with active alerts.
3. Verify the `Recommended specialists` section shows score, matched competencies, reasons, assignment count, and assigned status.
4. Configure competencies such as `Engine diagnostics` or `Vibration analysis` for a specialist.
5. Refresh recommendations and verify matching specialists rank higher.
6. Click `Assign` on a recommendation to use the existing admin assignment flow.
7. Verify the recommendation changes to `Already assigned`.

Duplicate assignments are reported by the backend as a conflict. Unsupported competency codes are rejected by the backend. Recommendations are advisory and rule-based; the administrator still makes the final assignment decision. Threshold editing is still unavailable in the administrator dashboard.

Telemetry for a created device can also be sent through MQTT.

MQTT topic format:

```text
autonexis/devices/{device_uid}/telemetry
```

Example:

```text
autonexis/devices/esp32-user-001/telemetry
```
