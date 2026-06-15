package api

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/device"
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

func TestRegisterRoutes(t *testing.T) {
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	vehicleHandler := vehicle.NewHandler(vehicleService{}, logger)
	deviceHandler := device.NewHandler(deviceService{}, logger)

	mux := http.NewServeMux()
	RegisterRoutes(mux, vehicleHandler, deviceHandler)

	paths := []string{
		"/api/v1/vehicles",
		"/api/v1/vehicles/" + testID,
		"/api/v1/devices",
		"/api/v1/devices/" + testID,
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
