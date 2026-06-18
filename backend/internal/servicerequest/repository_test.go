package servicerequest

import (
	"errors"
	"strings"
	"testing"

	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/notification"
)

func TestDuplicateOpenAlertRequestDetection(t *testing.T) {
	err := errors.New(
		`ERROR: duplicate key value violates unique constraint "vehicle_service_requests_open_source_alert_unique"`,
	)
	if !isDuplicateOpenAlertRequest(err) {
		t.Fatal("expected duplicate open alert request detection")
	}
}

func TestServiceRequestLifecycleNotificationInputs(t *testing.T) {
	item := Request{
		ID:      testRequestID,
		OwnerID: testOwnerID,
		Title:   "Engine diagnostics",
	}

	assigned := assignmentNotification(item)
	if assigned.UserID != testOwnerID ||
		assigned.ServiceRequestID == nil ||
		*assigned.ServiceRequestID != testRequestID ||
		assigned.NotificationType != notification.TypeServiceRequestAssigned ||
		assigned.Title != "Specialist assigned" ||
		!strings.Contains(assigned.Message, "Engine diagnostics") {
		t.Fatalf("unexpected assignment notification: %#v", assigned)
	}

	started := startedNotification(item)
	if started.NotificationType != notification.TypeServiceRequestStarted ||
		started.Title != "Service work started" ||
		!strings.Contains(started.Message, "Engine diagnostics") {
		t.Fatalf("unexpected started notification: %#v", started)
	}

	completed := completedNotification(item, "Battery terminal replaced.")
	if completed.NotificationType != notification.TypeServiceRequestCompleted ||
		completed.Title != "Service request completed" ||
		!strings.Contains(completed.Message, "Engine diagnostics") ||
		!strings.Contains(completed.Message, "Battery terminal replaced.") {
		t.Fatalf("unexpected completed notification: %#v", completed)
	}
}
