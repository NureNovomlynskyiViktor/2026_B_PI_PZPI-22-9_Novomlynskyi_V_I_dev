package alert

import (
	"context"
	"errors"
	"strconv"

	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/identifier"
)

const (
	DefaultLimit = 50
	MaxLimit     = 200
)

var (
	ErrInvalidVehicleID = errors.New("invalid vehicle ID")
	ErrInvalidAlertID   = errors.New("invalid alert ID")
	ErrInvalidLimit     = errors.New("invalid alert limit")
)

type Service interface {
	ListByVehicle(ctx context.Context, vehicleID string, limit int) ([]Alert, error)
	ListActiveByVehicle(ctx context.Context, vehicleID string) ([]Alert, error)
	GetByID(ctx context.Context, id string) (Alert, error)
	ResolveByID(ctx context.Context, id string) (Alert, error)
}

type service struct {
	repository Repository
}

func NewService(repository Repository) Service {
	return &service{repository: repository}
}

func (s *service) ListByVehicle(
	ctx context.Context,
	vehicleID string,
	limit int,
) ([]Alert, error) {
	if !identifier.IsUUID(vehicleID) {
		return nil, ErrInvalidVehicleID
	}
	if limit < 1 || limit > MaxLimit {
		return nil, ErrInvalidLimit
	}

	return s.repository.ListByVehicle(ctx, vehicleID, limit)
}

func (s *service) ListActiveByVehicle(
	ctx context.Context,
	vehicleID string,
) ([]Alert, error) {
	if !identifier.IsUUID(vehicleID) {
		return nil, ErrInvalidVehicleID
	}

	return s.repository.ListActiveByVehicle(ctx, vehicleID)
}

func (s *service) GetByID(ctx context.Context, id string) (Alert, error) {
	if !identifier.IsUUID(id) {
		return Alert{}, ErrInvalidAlertID
	}

	return s.repository.GetByID(ctx, id)
}

func (s *service) ResolveByID(ctx context.Context, id string) (Alert, error) {
	if !identifier.IsUUID(id) {
		return Alert{}, ErrInvalidAlertID
	}

	return s.repository.ResolveByID(ctx, id)
}

func ParseLimit(raw string) (int, error) {
	if raw == "" {
		return DefaultLimit, nil
	}

	limit, err := strconv.Atoi(raw)
	if err != nil || limit < 1 || limit > MaxLimit {
		return 0, ErrInvalidLimit
	}

	return limit, nil
}
