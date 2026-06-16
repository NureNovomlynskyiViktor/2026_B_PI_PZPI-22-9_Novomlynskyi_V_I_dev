package alert

import (
	"context"
	"testing"
)

type stubRepository struct {
	alerts []Alert
	alert  Alert
	err    error
}

func (s *stubRepository) ListByVehicle(
	context.Context,
	string,
	int,
) ([]Alert, error) {
	return s.alerts, s.err
}

func (s *stubRepository) ListActiveByVehicle(
	context.Context,
	string,
) ([]Alert, error) {
	return s.alerts, s.err
}

func (s *stubRepository) GetByID(context.Context, string) (Alert, error) {
	return s.alert, s.err
}

func (s *stubRepository) ResolveByID(context.Context, string) (Alert, error) {
	return s.alert, s.err
}

func TestParseLimit(t *testing.T) {
	tests := []struct {
		name    string
		raw     string
		want    int
		wantErr bool
	}{
		{name: "default", raw: "", want: DefaultLimit},
		{name: "valid", raw: "100", want: 100},
		{name: "maximum", raw: "200", want: MaxLimit},
		{name: "zero", raw: "0", wantErr: true},
		{name: "negative", raw: "-1", wantErr: true},
		{name: "too large", raw: "201", wantErr: true},
		{name: "not a number", raw: "many", wantErr: true},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := ParseLimit(tt.raw)
			if (err != nil) != tt.wantErr {
				t.Fatalf("ParseLimit() error = %v, wantErr %v", err, tt.wantErr)
			}
			if got != tt.want {
				t.Fatalf("ParseLimit() = %d, want %d", got, tt.want)
			}
		})
	}
}

func TestServiceRejectsInvalidIDs(t *testing.T) {
	service := NewService(&stubRepository{})

	if _, err := service.ListByVehicle(context.Background(), "invalid", DefaultLimit); err != ErrInvalidVehicleID {
		t.Fatalf("expected ErrInvalidVehicleID, got %v", err)
	}
	if _, err := service.ListActiveByVehicle(context.Background(), "invalid"); err != ErrInvalidVehicleID {
		t.Fatalf("expected ErrInvalidVehicleID, got %v", err)
	}
	if _, err := service.GetByID(context.Background(), "123"); err != ErrInvalidAlertID {
		t.Fatalf("expected ErrInvalidAlertID, got %v", err)
	}
	if _, err := service.ResolveByID(context.Background(), "123"); err != ErrInvalidAlertID {
		t.Fatalf("expected ErrInvalidAlertID, got %v", err)
	}
}
