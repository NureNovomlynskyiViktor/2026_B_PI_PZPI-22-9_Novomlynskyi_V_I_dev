# Autonexis Android Owner App

This directory contains the initial native Android Kotlin foundation for the Autonexis vehicle owner mobile app.

The app is intentionally simple at this stage. It is meant to demonstrate the owner-facing flow of the basic functional version while the web dashboard remains focused on technical specialist and administrator workflows.

## Implemented Screens

- Login screen.
- Owner vehicles screen.
- Connect vehicle screen with manual activation-code entry and QR scanning.
- Vehicle status/details screen.

The vehicle details screen shows:

- current user-owned vehicle data;
- assigned device information if available;
- overall vehicle status;
- latest telemetry summary;
- active alerts;
- read-only technical thresholds.

Threshold editing is not available in the owner mobile app.

## Backend API Integration

The app uses the existing backend endpoints:

- `POST /api/v1/auth/login`
- `GET /api/v1/auth/me`
- `GET /api/v1/me/vehicles`
- `POST /api/v1/me/vehicle-activations/claim`
- `GET /api/v1/me/vehicles/{vehicle_id}/status`
- `GET /api/v1/me/vehicles/{vehicle_id}/thresholds`

The JWT access token is stored in local `SharedPreferences` for this foundation step. A later production-oriented step should replace this with encrypted token storage.

## Vehicle Activation QR Codes

Administrators register unclaimed vehicles in the web dashboard. The dashboard displays a one-time plaintext activation code and a QR code only immediately after registration. The canonical QR payload format is:

```text
autonexis://vehicle-activation?code={ACTIVATION_CODE}
```

Example:

```text
autonexis://vehicle-activation?code=RNF6-CQSD
```

The QR code contains the same sensitive one-time activation credential as the displayed code. The owner app also supports manual code entry. Scanning a QR code only extracts and fills the activation-code field; the owner must review it and press `Connect`. The final claim still uses the existing authenticated endpoint:

```http
POST /api/v1/me/vehicle-activations/claim
```

## Demo Account

Use the development seed account:

- Email: `owner@example.com`
- Password: `DemoPass123!`

Seeded accounts are for local development and demonstration only.

## Backend Base URL

Default Android Emulator URL:

```text
http://10.0.2.2:8080
```

Use `10.0.2.2` because Android Emulator maps that address to the host machine running the Go backend.

For a USB-connected physical phone with adb reverse enabled:

```text
http://127.0.0.1:8080
```

Set up adb reverse from PowerShell:

```powershell
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
& $adb reverse tcp:8080 tcp:8080
```

The default API URL is generated into `BuildConfig.API_BASE_URL`. To override it locally, create or edit `mobile/android/local.properties`:

```properties
autonexis.apiBaseUrl=http://127.0.0.1:8080
```

Do not commit `local.properties`. The app still preserves any URL saved from the login screen in `SharedPreferences`.

## Run Backend Locally

From the repository root:

```powershell
docker compose up -d
```

Apply migrations and the development seed as described in `backend/README.md`, then start the backend:

```powershell
cd backend
go run ./cmd/server
```

## Open in Android Studio

1. Open Android Studio.
2. Select `Open`.
3. Choose `mobile/android`.
4. Let Android Studio sync Gradle.
5. Start an Android Emulator.
6. Run the `app` configuration.

On the login screen, keep the default backend URL for the emulator:

```text
http://10.0.2.2:8080
```

Then log in as `owner@example.com` with password `DemoPass123!`.

## Planned Next Steps

- Improve secure token storage.
- Add owner registration if the product flow requires it.
- Add push-notification foundation for critical alerts.
- Add better offline/error states.
- Add vehicle and device creation flows only if they are needed in the mobile client.
