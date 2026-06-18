package servicerequest

import (
	"errors"
	"testing"
)

func TestDuplicateOpenAlertRequestDetection(t *testing.T) {
	err := errors.New(
		`ERROR: duplicate key value violates unique constraint "vehicle_service_requests_open_source_alert_unique"`,
	)
	if !isDuplicateOpenAlertRequest(err) {
		t.Fatal("expected duplicate open alert request detection")
	}
}
