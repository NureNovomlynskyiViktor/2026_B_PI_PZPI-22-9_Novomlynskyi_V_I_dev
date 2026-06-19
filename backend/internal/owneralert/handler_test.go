package owneralert

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/alert"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/auth"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/vehicle"
)

const (
	testOwnerID   = "11111111-1111-1111-1111-111111111111"
	testVehicleID = "22222222-2222-2222-2222-222222222222"
	testAlertID   = "44444444-4444-4444-4444-444444444441"
)

type stubAlertService struct {
	alerts          []alert.Alert
	alert           alert.Alert
	resolved        alert.Alert
	err             error
	getErr          error
	resolveErr      error
	capturedID      string
	capturedVehicle string
	capturedLimit   int
	resolveCalls    int
}

func (s *stubAlertService) ListByVehicle(
	_ context.Context,
	vehicleID string,
	limit int,
) ([]alert.Alert, error) {
	s.capturedVehicle = vehicleID
	s.capturedLimit = limit
	return s.alerts, s.err
}

func (s *stubAlertService) ListActiveByVehicle(
	_ context.Context,
	vehicleID string,
) ([]alert.Alert, error) {
	s.capturedVehicle = vehicleID
	return s.alerts, s.err
}

func (s *stubAlertService) GetByID(_ context.Context, id string) (alert.Alert, error) {
	s.capturedID = id
	if s.getErr != nil {
		return alert.Alert{}, s.getErr
	}
	if s.err != nil {
		return alert.Alert{}, s.err
	}
	return s.alert, nil
}

func (s *stubAlertService) ResolveByID(
	_ context.Context,
	id string,
) (alert.Alert, error) {
	s.resolveCalls++
	s.capturedID = id
	if s.resolveErr != nil {
		return alert.Alert{}, s.resolveErr
	}
	return s.resolved, nil
}

type stubVehicleService struct {
	err             error
	capturedOwner   string
	capturedVehicle string
}

func (s *stubVehicleService) GetByIDForOwner(
	_ context.Context,
	ownerID string,
	vehicleID string,
) (vehicle.Vehicle, error) {
	s.capturedOwner = ownerID
	s.capturedVehicle = vehicleID
	if s.err != nil {
		return vehicle.Vehicle{}, s.err
	}
	return vehicle.Vehicle{ID: vehicleID, OwnerID: ownerID}, nil
}

func TestListByVehicleRequiresAuthenticatedUser(t *testing.T) {
	handler := NewHandler(
		&stubAlertService{},
		&stubVehicleService{},
		testLogger(),
	)
	request := httptest.NewRequest(
		http.MethodGet,
		"/api/v1/me/vehicles/"+testVehicleID+"/alerts",
		nil,
	)
	request.SetPathValue("vehicle_id", testVehicleID)
	recorder := httptest.NewRecorder()

	handler.ListByVehicle(recorder, request)

	if recorder.Code != http.StatusUnauthorized {
		t.Fatalf("expected status %d, got %d", http.StatusUnauthorized, recorder.Code)
	}
}

func TestListByVehicleRejectsInvalidUUID(t *testing.T) {
	handler := NewHandler(
		&stubAlertService{},
		&stubVehicleService{},
		testLogger(),
	)
	request := authenticatedRequest(
		http.MethodGet,
		"/api/v1/me/vehicles/not-a-uuid/alerts",
	)
	request.SetPathValue("vehicle_id", "not-a-uuid")
	recorder := httptest.NewRecorder()

	handler.ListByVehicle(recorder, request)

	if recorder.Code != http.StatusBadRequest {
		t.Fatalf("expected status %d, got %d", http.StatusBadRequest, recorder.Code)
	}
}

func TestListActiveForAnotherUsersVehicleReturnsNotFound(t *testing.T) {
	alertService := &stubAlertService{}
	handler := NewHandler(
		alertService,
		&stubVehicleService{err: vehicle.ErrNotFound},
		testLogger(),
	)
	request := authenticatedRequest(
		http.MethodGet,
		"/api/v1/me/vehicles/"+testVehicleID+"/alerts/active",
	)
	request.SetPathValue("vehicle_id", testVehicleID)
	recorder := httptest.NewRecorder()

	handler.ListActiveByVehicle(recorder, request)

	if recorder.Code != http.StatusNotFound {
		t.Fatalf("expected status %d, got %d", http.StatusNotFound, recorder.Code)
	}
	if alertService.capturedVehicle != "" {
		t.Fatal("expected alert service not to be called")
	}
}

func TestResolveOwnActiveAlertReturnsConflict(t *testing.T) {
	alertService := &stubAlertService{
		alert: alert.Alert{
			ID:        testAlertID,
			VehicleID: testVehicleID,
			Status:    alert.StatusActive,
		},
		resolveErr: alert.ErrActiveNotResolved,
	}
	handler := NewHandler(alertService, &stubVehicleService{}, testLogger())
	request := authenticatedRequest(
		http.MethodPatch,
		"/api/v1/me/alerts/"+testAlertID+"/resolve",
	)
	request.SetPathValue("alert_id", testAlertID)
	recorder := httptest.NewRecorder()

	handler.Resolve(recorder, request)

	if recorder.Code != http.StatusConflict {
		t.Fatalf("expected status %d, got %d", http.StatusConflict, recorder.Code)
	}
	if alertService.resolveCalls != 1 {
		t.Fatalf("expected one resolve call, got %d", alertService.resolveCalls)
	}
}

func TestResolveOwnClearedAlert(t *testing.T) {
	resolvedAt := time.Date(2026, 6, 16, 12, 0, 0, 0, time.UTC)
	alertService := &stubAlertService{
		alert: alert.Alert{
			ID:        testAlertID,
			VehicleID: testVehicleID,
			Status:    alert.StatusCleared,
		},
		resolved: alert.Alert{
			ID:         testAlertID,
			VehicleID:  testVehicleID,
			Status:     alert.StatusResolved,
			ResolvedAt: &resolvedAt,
		},
	}
	vehicleService := &stubVehicleService{}
	handler := NewHandler(alertService, vehicleService, testLogger())
	request := authenticatedRequest(
		http.MethodPatch,
		"/api/v1/me/alerts/"+testAlertID+"/resolve",
	)
	request.SetPathValue("alert_id", testAlertID)
	recorder := httptest.NewRecorder()

	handler.Resolve(recorder, request)

	if recorder.Code != http.StatusOK {
		t.Fatalf("expected status %d, got %d", http.StatusOK, recorder.Code)
	}
	if vehicleService.capturedOwner != testOwnerID {
		t.Fatalf("expected owner %s, got %s", testOwnerID, vehicleService.capturedOwner)
	}
	if vehicleService.capturedVehicle != testVehicleID {
		t.Fatalf(
			"expected vehicle %s, got %s",
			testVehicleID,
			vehicleService.capturedVehicle,
		)
	}
	if alertService.resolveCalls != 1 {
		t.Fatalf("expected one resolve call, got %d", alertService.resolveCalls)
	}
}

func TestResolveAlreadyResolvedAlertIsSafe(t *testing.T) {
	resolvedAt := time.Date(2026, 6, 16, 12, 0, 0, 0, time.UTC)
	alertService := &stubAlertService{
		alert: alert.Alert{
			ID:         testAlertID,
			VehicleID:  testVehicleID,
			Status:     alert.StatusResolved,
			ResolvedAt: &resolvedAt,
		},
		resolved: alert.Alert{
			ID:         testAlertID,
			VehicleID:  testVehicleID,
			Status:     alert.StatusResolved,
			ResolvedAt: &resolvedAt,
		},
	}
	handler := NewHandler(alertService, &stubVehicleService{}, testLogger())
	request := authenticatedRequest(
		http.MethodPatch,
		"/api/v1/me/alerts/"+testAlertID+"/resolve",
	)
	request.SetPathValue("alert_id", testAlertID)
	recorder := httptest.NewRecorder()

	handler.Resolve(recorder, request)

	if recorder.Code != http.StatusOK {
		t.Fatalf("expected status %d, got %d", http.StatusOK, recorder.Code)
	}
	if alertService.resolveCalls != 1 {
		t.Fatalf("expected one resolve call, got %d", alertService.resolveCalls)
	}
}

func TestResolveAnotherUsersAlertReturnsNotFound(t *testing.T) {
	alertService := &stubAlertService{
		alert: alert.Alert{
			ID:        testAlertID,
			VehicleID: testVehicleID,
			Status:    alert.StatusActive,
		},
	}
	handler := NewHandler(
		alertService,
		&stubVehicleService{err: vehicle.ErrNotFound},
		testLogger(),
	)
	request := authenticatedRequest(
		http.MethodPatch,
		"/api/v1/me/alerts/"+testAlertID+"/resolve",
	)
	request.SetPathValue("alert_id", testAlertID)
	recorder := httptest.NewRecorder()

	handler.Resolve(recorder, request)

	if recorder.Code != http.StatusNotFound {
		t.Fatalf("expected status %d, got %d", http.StatusNotFound, recorder.Code)
	}
	if alertService.resolveCalls != 0 {
		t.Fatal("expected resolve not to be called")
	}
}

func TestResolveRejectsInvalidAlertID(t *testing.T) {
	handler := NewHandler(
		&stubAlertService{},
		&stubVehicleService{},
		testLogger(),
	)
	request := authenticatedRequest(
		http.MethodPatch,
		"/api/v1/me/alerts/not-a-uuid/resolve",
	)
	request.SetPathValue("alert_id", "not-a-uuid")
	recorder := httptest.NewRecorder()

	handler.Resolve(recorder, request)

	if recorder.Code != http.StatusBadRequest {
		t.Fatalf("expected status %d, got %d", http.StatusBadRequest, recorder.Code)
	}
}

func authenticatedRequest(method string, path string) *http.Request {
	request := httptest.NewRequest(method, path, nil)
	return request.WithContext(auth.WithUser(
		request.Context(),
		auth.User{ID: testOwnerID, Email: "owner@example.com", Role: auth.DefaultRoleCode},
	))
}

func testLogger() *slog.Logger {
	return slog.New(slog.NewTextHandler(io.Discard, nil))
}
