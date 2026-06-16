package specialistvehicle

import (
	"context"
	"errors"
	"log/slog"
	"net/http"

	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/auth"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/identifier"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/ownerthreshold"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/response"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/specialistassignment"
	vehiclestatus "github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/status"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/threshold"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/vehicle"
)

type AssignmentService interface {
	ListVehiclesForSpecialist(ctx context.Context, specialistID string) ([]vehicle.Vehicle, error)
	GetAssignedVehicle(ctx context.Context, specialistID string, vehicleID string) (vehicle.Vehicle, error)
}

type StatusService interface {
	GetByVehicleID(ctx context.Context, vehicleID string) (vehiclestatus.VehicleStatus, error)
}

type ThresholdService interface {
	ListByVehicle(ctx context.Context, vehicleID string) ([]threshold.Setting, error)
}

type Handler struct {
	assignments AssignmentService
	statuses    StatusService
	thresholds  ThresholdService
	logger      *slog.Logger
}

func NewHandler(
	assignments AssignmentService,
	statuses StatusService,
	thresholds ThresholdService,
	logger *slog.Logger,
) *Handler {
	return &Handler{
		assignments: assignments,
		statuses:    statuses,
		thresholds:  thresholds,
		logger:      logger,
	}
}

func (h *Handler) List(w http.ResponseWriter, r *http.Request) {
	user, ok := specialistUser(w, r)
	if !ok {
		return
	}

	vehicles, err := h.assignments.ListVehiclesForSpecialist(r.Context(), user.ID)
	if errors.Is(err, specialistassignment.ErrInvalidSpecialistID) {
		response.Error(w, http.StatusBadRequest, "invalid specialist_id")
		return
	}
	if err != nil {
		h.logger.Error(
			"failed to list specialist vehicles",
			"specialist_id", user.ID,
			"error", err,
		)
		response.Error(w, http.StatusInternalServerError, "internal server error")
		return
	}

	response.JSON(w, http.StatusOK, vehicles)
}

func (h *Handler) Status(w http.ResponseWriter, r *http.Request) {
	user, vehicleID, ok := h.assignedVehicle(w, r)
	if !ok {
		return
	}

	currentStatus, err := h.statuses.GetByVehicleID(r.Context(), vehicleID)
	if errors.Is(err, vehiclestatus.ErrInvalidVehicleID) {
		response.Error(w, http.StatusBadRequest, "invalid vehicle_id")
		return
	}
	if errors.Is(err, vehiclestatus.ErrVehicleNotFound) {
		response.Error(w, http.StatusNotFound, "vehicle not found")
		return
	}
	if err != nil {
		h.logger.Error(
			"failed to get specialist vehicle status",
			"specialist_id", user.ID,
			"vehicle_id", vehicleID,
			"error", err,
		)
		response.Error(w, http.StatusInternalServerError, "internal server error")
		return
	}

	response.JSON(w, http.StatusOK, currentStatus)
}

func (h *Handler) Thresholds(w http.ResponseWriter, r *http.Request) {
	user, vehicleID, ok := h.assignedVehicle(w, r)
	if !ok {
		return
	}

	settings, err := h.thresholds.ListByVehicle(r.Context(), vehicleID)
	if err != nil {
		h.logger.Error(
			"failed to list specialist vehicle thresholds",
			"specialist_id", user.ID,
			"vehicle_id", vehicleID,
			"error", err,
		)
		response.Error(w, http.StatusInternalServerError, "internal server error")
		return
	}

	response.JSON(w, http.StatusOK, ownerthreshold.BuildRules(settings))
}

func (h *Handler) assignedVehicle(
	w http.ResponseWriter,
	r *http.Request,
) (auth.User, string, bool) {
	user, ok := specialistUser(w, r)
	if !ok {
		return auth.User{}, "", false
	}

	vehicleID := r.PathValue("vehicle_id")
	if !identifier.IsUUID(vehicleID) {
		response.Error(w, http.StatusBadRequest, "invalid vehicle_id")
		return auth.User{}, "", false
	}

	if _, err := h.assignments.GetAssignedVehicle(r.Context(), user.ID, vehicleID); err != nil {
		if errors.Is(err, vehicle.ErrNotFound) {
			response.Error(w, http.StatusNotFound, "vehicle not found")
			return auth.User{}, "", false
		}
		if errors.Is(err, specialistassignment.ErrInvalidSpecialistID) ||
			errors.Is(err, specialistassignment.ErrInvalidVehicleID) {
			response.Error(w, http.StatusBadRequest, "invalid specialist vehicle request")
			return auth.User{}, "", false
		}
		h.logger.Error(
			"failed to verify specialist vehicle assignment",
			"specialist_id", user.ID,
			"vehicle_id", vehicleID,
			"error", err,
		)
		response.Error(w, http.StatusInternalServerError, "internal server error")
		return auth.User{}, "", false
	}

	return user, vehicleID, true
}

func specialistUser(w http.ResponseWriter, r *http.Request) (auth.User, bool) {
	user, ok := auth.UserFromContext(r.Context())
	if !ok {
		response.Error(w, http.StatusUnauthorized, "missing or invalid token")
		return auth.User{}, false
	}
	if user.Role != auth.TechnicalSpecialistRoleCode {
		response.Error(w, http.StatusForbidden, "technical specialist role required")
		return auth.User{}, false
	}

	return user, true
}
