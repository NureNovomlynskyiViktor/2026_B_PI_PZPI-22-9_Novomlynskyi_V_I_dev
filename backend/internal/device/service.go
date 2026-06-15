package device

import (
	"context"

	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/identifier"
)

type Service interface {
	List(ctx context.Context) ([]Device, error)
	GetByID(ctx context.Context, id string) (Device, error)
	GetByUID(ctx context.Context, deviceUID string) (Device, error)
	GetByVehicleID(ctx context.Context, vehicleID string) (Device, error)
}

type service struct {
	repository Repository
}

func NewService(repository Repository) Service {
	return &service{repository: repository}
}

func (s *service) List(ctx context.Context) ([]Device, error) {
	return s.repository.List(ctx)
}

func (s *service) GetByID(ctx context.Context, id string) (Device, error) {
	if !identifier.IsUUID(id) {
		return Device{}, ErrNotFound
	}

	return s.repository.GetByID(ctx, id)
}

func (s *service) GetByUID(
	ctx context.Context,
	deviceUID string,
) (Device, error) {
	if !identifier.IsDeviceUID(deviceUID) {
		return Device{}, ErrNotFound
	}

	return s.repository.GetByUID(ctx, deviceUID)
}

func (s *service) GetByVehicleID(
	ctx context.Context,
	vehicleID string,
) (Device, error) {
	if !identifier.IsUUID(vehicleID) {
		return Device{}, ErrNotFound
	}

	return s.repository.GetByVehicleID(ctx, vehicleID)
}
