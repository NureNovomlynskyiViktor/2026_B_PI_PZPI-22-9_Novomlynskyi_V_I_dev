package api

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/alert"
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

func TestRegisterRoutes(t *testing.T) {
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	vehicleHandler := vehicle.NewHandler(vehicleService{}, logger)
	deviceHandler := device.NewHandler(deviceService{}, logger)
	telemetryHandler := telemetry.NewHandler(telemetryService{}, logger)
	alertHandler := alert.NewHandler(alertService{}, logger)
	statusHandler := vehiclestatus.NewHandler(statusService{}, logger)

	mux := http.NewServeMux()
	RegisterRoutes(
		mux,
		vehicleHandler,
		deviceHandler,
		telemetryHandler,
		alertHandler,
		statusHandler,
	)

	paths := []string{
		"/api/v1/vehicles",
		"/api/v1/vehicles/" + testID,
		"/api/v1/devices",
		"/api/v1/devices/" + testID,
		"/api/v1/vehicles/" + testID + "/telemetry",
		"/api/v1/vehicles/" + testID + "/telemetry/latest",
		"/api/v1/vehicles/" + testID + "/alerts",
		"/api/v1/vehicles/" + testID + "/alerts/active",
		"/api/v1/alerts/" + testID,
		"/api/v1/vehicles/" + testID + "/status",
	}

	for _, path := range paths {
		t.Run(path, func(t *testing.T) {
			request := httptest.NewRequest(http.MethodGet, path, nil)
			recorder := httptest.NewRecorder()

			mux.ServeHTTP(recorder, request)

			if recorder.Code != http.StatusOK {
				t.Fatalf("expected status %d, got %d", http.StatusOK, recorder.Code)
			}
		})
	}
}
