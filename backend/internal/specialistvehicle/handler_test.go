package specialistvehicle

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/alert"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/auth"
	vehiclestatus "github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/status"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/threshold"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/vehicle"
)

const (
	testSpecialistID = "33333333-3333-3333-3333-333333333333"
	testVehicleID    = "22222222-2222-2222-2222-222222222222"
)

type stubAssignmentService struct {
	err error
}

func (s *stubAssignmentService) ListVehiclesForSpecialist(
	context.Context,
	string,
) ([]vehicle.Vehicle, error) {
	return []vehicle.Vehicle{{ID: testVehicleID}}, s.err
}

func (s *stubAssignmentService) GetAssignedVehicle(
	context.Context,
	string,
	string,
) (vehicle.Vehicle, error) {
	return vehicle.Vehicle{ID: testVehicleID}, s.err
}

type stubStatusService struct{}

func (stubStatusService) GetByVehicleID(
	context.Context,
	string,
) (vehiclestatus.VehicleStatus, error) {
	return vehiclestatus.VehicleStatus{
		Vehicle:       vehicle.Vehicle{ID: testVehicleID},
		ActiveAlerts:  []alert.Alert{},
		OverallStatus: "normal",
	}, nil
}

type stubThresholdService struct{}

func (stubThresholdService) ListByVehicle(
	context.Context,
	string,
) ([]threshold.Setting, error) {
	return []threshold.Setting{{
		ID:            "55555555-5555-5555-5555-555555555551",
		VehicleID:     testVehicleID,
		Parameter:     "engine_temperature",
		WarningValue:  90,
		CriticalValue: 105,
	}}, nil
}

func TestListRequiresTechnicalSpecialistRole(t *testing.T) {
	handler := NewHandler(
		&stubAssignmentService{},
		stubStatusService{},
		stubThresholdService{},
		testLogger(),
	)
	request := requestWithUser(
		http.MethodGet,
		"/api/v1/specialist/vehicles",
		auth.DefaultRoleCode,
	)
	recorder := httptest.NewRecorder()

	handler.List(recorder, request)

	if recorder.Code != http.StatusForbidden {
		t.Fatalf("expected status %d, got %d", http.StatusForbidden, recorder.Code)
	}
}

func TestStatusForUnassignedVehicleReturnsNotFound(t *testing.T) {
	handler := NewHandler(
		&stubAssignmentService{err: vehicle.ErrNotFound},
		stubStatusService{},
		stubThresholdService{},
		testLogger(),
	)
	request := requestWithUser(
		http.MethodGet,
		"/api/v1/specialist/vehicles/"+testVehicleID+"/status",
		auth.TechnicalSpecialistRoleCode,
	)
	request.SetPathValue("vehicle_id", testVehicleID)
	recorder := httptest.NewRecorder()

	handler.Status(recorder, request)

	if recorder.Code != http.StatusNotFound {
		t.Fatalf("expected status %d, got %d", http.StatusNotFound, recorder.Code)
	}
}

func TestThresholdsForAssignedVehicle(t *testing.T) {
	handler := NewHandler(
		&stubAssignmentService{},
		stubStatusService{},
		stubThresholdService{},
		testLogger(),
	)
	request := requestWithUser(
		http.MethodGet,
		"/api/v1/specialist/vehicles/"+testVehicleID+"/thresholds",
		auth.TechnicalSpecialistRoleCode,
	)
	request.SetPathValue("vehicle_id", testVehicleID)
	recorder := httptest.NewRecorder()

	handler.Thresholds(recorder, request)

	if recorder.Code != http.StatusOK {
		t.Fatalf("expected status %d, got %d", http.StatusOK, recorder.Code)
	}
}

func TestThresholdsRejectInvalidVehicleID(t *testing.T) {
	handler := NewHandler(
		&stubAssignmentService{},
		stubStatusService{},
		stubThresholdService{},
		testLogger(),
	)
	request := requestWithUser(
		http.MethodGet,
		"/api/v1/specialist/vehicles/not-a-uuid/thresholds",
		auth.TechnicalSpecialistRoleCode,
	)
	request.SetPathValue("vehicle_id", "not-a-uuid")
	recorder := httptest.NewRecorder()

	handler.Thresholds(recorder, request)

	if recorder.Code != http.StatusBadRequest {
		t.Fatalf("expected status %d, got %d", http.StatusBadRequest, recorder.Code)
	}
}

func requestWithUser(method string, target string, role string) *http.Request {
	request := httptest.NewRequest(method, target, nil)
	return request.WithContext(auth.WithUser(
		request.Context(),
		auth.User{ID: testSpecialistID, Email: "specialist@example.com", Role: role},
	))
}

func testLogger() *slog.Logger {
	return slog.New(slog.NewTextHandler(io.Discard, nil))
}
