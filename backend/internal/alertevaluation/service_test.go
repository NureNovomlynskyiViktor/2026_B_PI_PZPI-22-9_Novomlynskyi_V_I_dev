package alertevaluation

import (
	"context"
	"errors"
	"testing"

	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/alert"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/notification"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/telemetry"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/threshold"
	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/vehicle"
)

const (
	evaluationVehicleID = "22222222-2222-2222-2222-222222222222"
	evaluationOwnerID   = "11111111-1111-1111-1111-111111111111"
)

type vehicleService struct {
	err error
}

func (s vehicleService) GetByID(context.Context, string) (vehicle.Vehicle, error) {
	return vehicle.Vehicle{
		ID:      evaluationVehicleID,
		OwnerID: evaluationOwnerID,
		Brand:   "Toyota",
		Model:   "Corolla",
	}, s.err
}

type telemetryService struct {
	record telemetry.Record
	err    error
}

func (s telemetryService) LatestByVehicle(
	context.Context,
	string,
) (telemetry.Record, error) {
	return s.record, s.err
}

type thresholdService struct {
	settings []threshold.Setting
	err      error
}

func (s thresholdService) ListByVehicle(
	context.Context,
	string,
) ([]threshold.Setting, error) {
	return s.settings, s.err
}

type alertWriter struct {
	existing map[string]alert.Alert
	inputs   []alert.NewAlert
	err      error
}

func (w *alertWriter) CreateOrGetActive(
	_ context.Context,
	input alert.NewAlert,
) (alert.Alert, bool, error) {
	w.inputs = append(w.inputs, input)
	if w.err != nil {
		return alert.Alert{}, false, w.err
	}

	key := input.Type + ":" + input.Severity
	if existing, ok := w.existing[key]; ok {
		return existing, false, nil
	}

	return alert.Alert{
		ID:                "created-" + key,
		VehicleID:         input.VehicleID,
		TelemetryRecordID: input.TelemetryRecordID,
		Type:              input.Type,
		Severity:          input.Severity,
		Status:            "active",
		Message:           input.Message,
	}, true, nil
}

type notificationWriter struct {
	inputs []notification.NewNotification
	err    error
}

func (w *notificationWriter) Create(
	_ context.Context,
	input notification.NewNotification,
) (notification.Notification, error) {
	w.inputs = append(w.inputs, input)
	if w.err != nil {
		return notification.Notification{}, w.err
	}

	return notification.Notification{
		ID:      "notification-" + input.AlertID,
		UserID:  input.UserID,
		AlertID: input.AlertID,
		Title:   input.Title,
		Message: input.Message,
	}, nil
}

func TestServiceEvaluate(t *testing.T) {
	record := telemetry.Record{
		ID:                5,
		VehicleID:         evaluationVehicleID,
		EngineTemperature: 94.1,
		BatteryVoltage:    13.7,
		VibrationLevel:    1.9,
		RPM:               2400,
	}
	settings := []threshold.Setting{
		{Parameter: "engine_temperature", WarningValue: 90, CriticalValue: 105},
		{Parameter: "battery_voltage", WarningValue: 12.2, CriticalValue: 11.5},
		{Parameter: "vibration_level", WarningValue: 1.5, CriticalValue: 1.8},
		{Parameter: "rpm", WarningValue: 2200, CriticalValue: 3500},
	}
	writer := &alertWriter{
		existing: map[string]alert.Alert{
			"engine_temperature:warning": {
				ID:       "existing-warning",
				Type:     "engine_temperature",
				Severity: "warning",
			},
			"vibration_level:critical": {
				ID:       "existing-critical",
				Type:     "vibration_level",
				Severity: "critical",
			},
		},
	}
	notifications := &notificationWriter{}
	service := NewService(
		vehicleService{},
		telemetryService{record: record},
		thresholdService{settings: settings},
		writer,
		notifications,
	)

	result, err := service.Evaluate(context.Background(), evaluationVehicleID)
	if err != nil {
		t.Fatalf("Evaluate() returned an error: %v", err)
	}
	if result.TelemetryRecordID != 5 {
		t.Fatalf("expected telemetry record 5, got %d", result.TelemetryRecordID)
	}
	if result.EvaluatedRules != 4 {
		t.Fatalf("expected 4 evaluated rules, got %d", result.EvaluatedRules)
	}
	if len(result.CreatedAlerts) != 1 || result.CreatedAlerts[0].Type != "rpm" {
		t.Fatalf("expected one created RPM alert, got %#v", result.CreatedAlerts)
	}
	if len(result.ExistingAlerts) != 2 {
		t.Fatalf("expected two existing alerts, got %d", len(result.ExistingAlerts))
	}
	if result.OverallResult != "critical" {
		t.Fatalf("expected critical result, got %s", result.OverallResult)
	}
	if len(writer.inputs) != 3 {
		t.Fatalf("expected three exceeded thresholds, got %d", len(writer.inputs))
	}
	if len(notifications.inputs) != 1 {
		t.Fatalf("expected one notification for created alert, got %d", len(notifications.inputs))
	}
	if notifications.inputs[0].UserID != evaluationOwnerID {
		t.Fatalf("expected owner notification for %s, got %s", evaluationOwnerID, notifications.inputs[0].UserID)
	}
}

func TestEvaluateRecordCreatesNotificationForNewWarningAlert(t *testing.T) {
	notifications := &notificationWriter{}
	service := NewService(
		vehicleService{},
		telemetryService{},
		thresholdService{settings: []threshold.Setting{
			{Parameter: "engine_temperature", WarningValue: 90, CriticalValue: 105},
		}},
		&alertWriter{},
		notifications,
	)

	result, err := service.EvaluateRecord(
		context.Background(),
		telemetry.Record{
			ID:                7,
			VehicleID:         evaluationVehicleID,
			EngineTemperature: 95,
		},
	)
	if err != nil {
		t.Fatalf("EvaluateRecord() returned an error: %v", err)
	}
	if len(result.CreatedAlerts) != 1 || result.CreatedAlerts[0].Severity != "warning" {
		t.Fatalf("expected one warning alert, got %#v", result.CreatedAlerts)
	}
	if len(notifications.inputs) != 1 {
		t.Fatalf("expected one notification, got %d", len(notifications.inputs))
	}
	if notifications.inputs[0].AlertID != result.CreatedAlerts[0].ID {
		t.Fatalf("expected notification linked to created alert")
	}
	if notifications.inputs[0].Title != "WARNING alert: engine_temperature" {
		t.Fatalf("unexpected notification title: %q", notifications.inputs[0].Title)
	}
}

func TestEvaluateRecordCreatesNotificationForNewCriticalAlert(t *testing.T) {
	notifications := &notificationWriter{}
	service := NewService(
		vehicleService{},
		telemetryService{},
		thresholdService{settings: []threshold.Setting{
			{Parameter: "vibration_level", WarningValue: 1.5, CriticalValue: 2.0},
		}},
		&alertWriter{},
		notifications,
	)

	result, err := service.EvaluateRecord(
		context.Background(),
		telemetry.Record{
			ID:             8,
			VehicleID:      evaluationVehicleID,
			VibrationLevel: 2.7,
		},
	)
	if err != nil {
		t.Fatalf("EvaluateRecord() returned an error: %v", err)
	}
	if len(result.CreatedAlerts) != 1 || result.CreatedAlerts[0].Severity != "critical" {
		t.Fatalf("expected one critical alert, got %#v", result.CreatedAlerts)
	}
	if len(notifications.inputs) != 1 {
		t.Fatalf("expected one notification, got %d", len(notifications.inputs))
	}
	if notifications.inputs[0].Title != "CRITICAL alert: vibration_level" {
		t.Fatalf("unexpected notification title: %q", notifications.inputs[0].Title)
	}
}

func TestEvaluateRecordSkipsNotificationForExistingAlert(t *testing.T) {
	notifications := &notificationWriter{}
	service := NewService(
		vehicleService{},
		telemetryService{},
		thresholdService{settings: []threshold.Setting{
			{Parameter: "rpm", WarningValue: 2200, CriticalValue: 3500},
		}},
		&alertWriter{
			existing: map[string]alert.Alert{
				"rpm:warning": {
					ID:       "existing-rpm-warning",
					Type:     "rpm",
					Severity: "warning",
				},
			},
		},
		notifications,
	)

	result, err := service.EvaluateRecord(
		context.Background(),
		telemetry.Record{
			ID:        9,
			VehicleID: evaluationVehicleID,
			RPM:       2500,
		},
	)
	if err != nil {
		t.Fatalf("EvaluateRecord() returned an error: %v", err)
	}
	if len(result.CreatedAlerts) != 0 || len(result.ExistingAlerts) != 1 {
		t.Fatalf("expected existing alert only, got created=%#v existing=%#v", result.CreatedAlerts, result.ExistingAlerts)
	}
	if len(notifications.inputs) != 0 {
		t.Fatalf("expected no duplicate notification, got %d", len(notifications.inputs))
	}
}

func TestEvaluateSupportsAllTelemetryFields(t *testing.T) {
	record := telemetry.Record{
		EngineTemperature: 101,
		BatteryVoltage:    11,
		VibrationLevel:    3,
		RPM:               4000,
		Speed:             140,
		FuelLevel:         9,
	}
	tests := []struct {
		parameter string
		warning   float64
		critical  float64
	}{
		{parameter: "engine_temperature", warning: 90, critical: 100},
		{parameter: "battery_voltage", warning: 12, critical: 11.5},
		{parameter: "vibration_level", warning: 2, critical: 2.5},
		{parameter: "rpm", warning: 3000, critical: 3500},
		{parameter: "speed", warning: 120, critical: 130},
		{parameter: "fuel_level", warning: 15, critical: 10},
	}

	for _, tt := range tests {
		t.Run(tt.parameter, func(t *testing.T) {
			_, severity, exceeded := evaluate(
				record,
				threshold.Setting{
					Parameter:     tt.parameter,
					WarningValue:  tt.warning,
					CriticalValue: tt.critical,
				},
			)
			if !exceeded || severity != "critical" {
				t.Fatalf("expected critical threshold result, got %q", severity)
			}
		})
	}
}

func TestServiceValidationAndNotFoundErrors(t *testing.T) {
	service := NewService(
		vehicleService{},
		telemetryService{},
		thresholdService{},
		&alertWriter{},
		&notificationWriter{},
	)
	if _, err := service.Evaluate(context.Background(), "invalid"); !errors.Is(err, ErrInvalidVehicleID) {
		t.Fatalf("expected ErrInvalidVehicleID, got %v", err)
	}

	service = NewService(
		vehicleService{err: vehicle.ErrNotFound},
		telemetryService{},
		thresholdService{},
		&alertWriter{},
		&notificationWriter{},
	)
	if _, err := service.Evaluate(context.Background(), evaluationVehicleID); !errors.Is(err, ErrVehicleNotFound) {
		t.Fatalf("expected ErrVehicleNotFound, got %v", err)
	}

	service = NewService(
		vehicleService{},
		telemetryService{err: telemetry.ErrNotFound},
		thresholdService{},
		&alertWriter{},
		&notificationWriter{},
	)
	if _, err := service.Evaluate(context.Background(), evaluationVehicleID); !errors.Is(err, ErrTelemetryNotFound) {
		t.Fatalf("expected ErrTelemetryNotFound, got %v", err)
	}
}
