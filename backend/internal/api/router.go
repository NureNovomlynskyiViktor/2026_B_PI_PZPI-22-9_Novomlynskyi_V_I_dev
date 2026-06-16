package api

import (
	"log/slog"
	"net/http"

	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/alert"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/alertevaluation"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/auth"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/device"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/owneralert"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/ownerdevice"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/ownertelemetry"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/ownerthreshold"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/ownervehicle"
	vehiclestatus "github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/status"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/telemetry"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/telemetryingestion"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/vehicle"
)

func RegisterRoutes(
	mux *http.ServeMux,
	vehicleHandler *vehicle.Handler,
	deviceHandler *device.Handler,
	telemetryHandler *telemetry.Handler,
	alertHandler *alert.Handler,
	statusHandler *vehiclestatus.Handler,
	alertEvaluationHandler *alertevaluation.Handler,
	telemetryIngestionHandler *telemetryingestion.Handler,
	authHandler *auth.Handler,
	ownerVehicleHandler *ownervehicle.Handler,
	ownerDeviceHandler *ownerdevice.Handler,
	ownerTelemetryHandler *ownertelemetry.Handler,
	ownerAlertHandler *owneralert.Handler,
	ownerThresholdHandler *ownerthreshold.Handler,
	authService auth.Service,
	logger *slog.Logger,
) {
	mux.HandleFunc("POST /api/v1/auth/register", authHandler.Register)
	mux.HandleFunc("POST /api/v1/auth/login", authHandler.Login)
	mux.HandleFunc("GET /api/v1/auth/me", authHandler.Me)
	mux.HandleFunc(
		"GET /api/v1/me/vehicles",
		auth.RequireUser(authService, logger, ownerVehicleHandler.List),
	)
	mux.HandleFunc(
		"POST /api/v1/me/vehicles",
		auth.RequireUser(authService, logger, ownerVehicleHandler.Create),
	)
	mux.HandleFunc(
		"GET /api/v1/me/vehicles/{vehicle_id}",
		auth.RequireUser(authService, logger, ownerVehicleHandler.GetByID),
	)
	mux.HandleFunc(
		"GET /api/v1/me/vehicles/{vehicle_id}/status",
		auth.RequireUser(authService, logger, ownerVehicleHandler.Status),
	)
	mux.HandleFunc(
		"GET /api/v1/me/vehicles/{vehicle_id}/devices",
		auth.RequireUser(authService, logger, ownerDeviceHandler.ListByVehicle),
	)
	mux.HandleFunc(
		"GET /api/v1/me/vehicles/{vehicle_id}/telemetry",
		auth.RequireUser(authService, logger, ownerTelemetryHandler.ListByVehicle),
	)
	mux.HandleFunc(
		"GET /api/v1/me/vehicles/{vehicle_id}/alerts",
		auth.RequireUser(authService, logger, ownerAlertHandler.ListByVehicle),
	)
	mux.HandleFunc(
		"GET /api/v1/me/vehicles/{vehicle_id}/alerts/active",
		auth.RequireUser(authService, logger, ownerAlertHandler.ListActiveByVehicle),
	)
	mux.HandleFunc(
		"GET /api/v1/me/vehicles/{vehicle_id}/thresholds",
		auth.RequireUser(authService, logger, ownerThresholdHandler.ListByVehicle),
	)
	mux.HandleFunc(
		"POST /api/v1/me/vehicles/{vehicle_id}/devices",
		auth.RequireUser(authService, logger, ownerDeviceHandler.CreateForVehicle),
	)
	mux.HandleFunc(
		"GET /api/v1/me/devices",
		auth.RequireUser(authService, logger, ownerDeviceHandler.List),
	)
	mux.HandleFunc(
		"GET /api/v1/me/devices/{device_id}",
		auth.RequireUser(authService, logger, ownerDeviceHandler.GetByID),
	)
	mux.HandleFunc(
		"PATCH /api/v1/me/alerts/{alert_id}/resolve",
		auth.RequireUser(authService, logger, ownerAlertHandler.Resolve),
	)
	mux.HandleFunc("GET /api/v1/vehicles", vehicleHandler.List)
	mux.HandleFunc("GET /api/v1/vehicles/{id}", vehicleHandler.GetByID)
	mux.HandleFunc("GET /api/v1/devices", deviceHandler.List)
	mux.HandleFunc("GET /api/v1/devices/{id}", deviceHandler.GetByID)
	mux.HandleFunc(
		"GET /api/v1/vehicles/{vehicle_id}/telemetry",
		telemetryHandler.ListByVehicle,
	)
	mux.HandleFunc(
		"GET /api/v1/vehicles/{vehicle_id}/telemetry/latest",
		telemetryHandler.LatestByVehicle,
	)
	mux.HandleFunc(
		"GET /api/v1/vehicles/{vehicle_id}/alerts",
		alertHandler.ListByVehicle,
	)
	mux.HandleFunc(
		"GET /api/v1/vehicles/{vehicle_id}/alerts/active",
		alertHandler.ListActiveByVehicle,
	)
	mux.HandleFunc("GET /api/v1/alerts/{id}", alertHandler.GetByID)
	mux.HandleFunc(
		"GET /api/v1/vehicles/{vehicle_id}/status",
		statusHandler.GetByVehicleID,
	)
	mux.HandleFunc(
		"POST /api/v1/vehicles/{vehicle_id}/alerts/evaluate",
		alertEvaluationHandler.Evaluate,
	)
	mux.HandleFunc(
		"POST /api/v1/devices/{device_uid}/telemetry",
		telemetryIngestionHandler.Ingest,
	)
}
