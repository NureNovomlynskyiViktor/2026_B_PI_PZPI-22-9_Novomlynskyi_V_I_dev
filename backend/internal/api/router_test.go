package api

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/alert"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/alertevaluation"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/device"
	vehiclestatus "github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/status"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/telemetry"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/vehicle"
)

const testID = "11111111-1111-1111-1111-111111111111"

type vehicleService struct{}

func (vehicleService) List(context.Context) ([]vehicle.Vehicle, error) {
	return []vehicle.Vehicle{}, nil
}

func (vehicleService) GetByID(context.Context, string) (vehicle.Vehicle, error) {
	return vehicle.Vehicle{ID: testID}, nil
}

type deviceService struct{}

func (deviceService) List(context.Context) ([]device.Device, error) {
	return []device.Device{}, nil
}

func (deviceService) GetByID(context.Context, string) (device.Device, error) {
	return device.Device{ID: testID}, nil
}

func (deviceService) GetByVehicleID(context.Context, string) (device.Device, error) {
	return device.Device{ID: testID}, nil
}

type telemetryService struct{}

func (telemetryService) ListByVehicle(
	context.Context,
	string,
	int,
) ([]telemetry.Record, error) {
	return []telemetry.Record{}, nil
}

func (telemetryService) LatestByVehicle(
	context.Context,
	string,
) (telemetry.Record, error) {
	return telemetry.Record{VehicleID: testID}, nil
}

type alertService struct{}

func (alertService) ListByVehicle(
	context.Context,
	string,
	int,
) ([]alert.Alert, error) {
	return []alert.Alert{}, nil
}

func (alertService) ListActiveByVehicle(
	context.Context,
	string,
) ([]alert.Alert, error) {
	return []alert.Alert{}, nil
}

func (alertService) GetByID(context.Context, string) (alert.Alert, error) {
	return alert.Alert{ID: testID}, nil
}

type statusService struct{}

func (statusService) GetByVehicleID(
	context.Context,
	string,
) (vehiclestatus.VehicleStatus, error) {
	return vehiclestatus.VehicleStatus{
		Vehicle:       vehicle.Vehicle{ID: testID},
		ActiveAlerts:  []alert.Alert{},
		OverallStatus: "normal",
	}, nil
}

type alertEvaluationService struct{}

func (alertEvaluationService) Evaluate(
	context.Context,
	string,
) (alertevaluation.Result, error) {
	return alertevaluation.Result{
		VehicleID:      testID,
		CreatedAlerts:  []alert.Alert{},
		ExistingAlerts: []alert.Alert{},
		OverallResult:  "normal",
	}, nil
}

func TestRegisterRoutes(t *testing.T) {
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	vehicleHandler := vehicle.NewHandler(vehicleService{}, logger)
	deviceHandler := device.NewHandler(deviceService{}, logger)
	telemetryHandler := telemetry.NewHandler(telemetryService{}, logger)
	alertHandler := alert.NewHandler(alertService{}, logger)
	statusHandler := vehiclestatus.NewHandler(statusService{}, logger)
	alertEvaluationHandler := alertevaluation.NewHandler(
		alertEvaluationService{},
		logger,
	)

	mux := http.NewServeMux()
	RegisterRoutes(
		mux,
		vehicleHandler,
		deviceHandler,
		telemetryHandler,
		alertHandler,
		statusHandler,
		alertEvaluationHandler,
	)

	routes := []struct {
		method string
		path   string
	}{
		{method: http.MethodGet, path: "/api/v1/vehicles"},
		{method: http.MethodGet, path: "/api/v1/vehicles/" + testID},
		{method: http.MethodGet, path: "/api/v1/devices"},
		{method: http.MethodGet, path: "/api/v1/devices/" + testID},
		{method: http.MethodGet, path: "/api/v1/vehicles/" + testID + "/telemetry"},
		{method: http.MethodGet, path: "/api/v1/vehicles/" + testID + "/telemetry/latest"},
		{method: http.MethodGet, path: "/api/v1/vehicles/" + testID + "/alerts"},
		{method: http.MethodGet, path: "/api/v1/vehicles/" + testID + "/alerts/active"},
		{method: http.MethodGet, path: "/api/v1/alerts/" + testID},
		{method: http.MethodGet, path: "/api/v1/vehicles/" + testID + "/status"},
		{
			method: http.MethodPost,
			path:   "/api/v1/vehicles/" + testID + "/alerts/evaluate",
		},
	}

	for _, route := range routes {
		t.Run(route.method+" "+route.path, func(t *testing.T) {
			request := httptest.NewRequest(route.method, route.path, nil)
			recorder := httptest.NewRecorder()

			mux.ServeHTTP(recorder, request)

			if recorder.Code != http.StatusOK {
				t.Fatalf("expected status %d, got %d", http.StatusOK, recorder.Code)
			}
		})
	}
}
