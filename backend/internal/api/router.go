package api

import (
	"net/http"

	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/device"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/vehicle"
)

func RegisterRoutes(
	mux *http.ServeMux,
	vehicleHandler *vehicle.Handler,
	deviceHandler *device.Handler,
) {
	mux.HandleFunc("GET /api/v1/vehicles", vehicleHandler.List)
	mux.HandleFunc("GET /api/v1/vehicles/{id}", vehicleHandler.GetByID)
	mux.HandleFunc("GET /api/v1/devices", deviceHandler.List)
	mux.HandleFunc("GET /api/v1/devices/{id}", deviceHandler.GetByID)
}
