package vehicle

import (
	"context"

	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/identifier"
)

type Service interface {
	List(ctx context.Context) ([]Vehicle, error)
	GetByID(ctx context.Context, id string) (Vehicle, error)
}

type service struct {
	repository Repository
}

func NewService(repository Repository) Service {
	return &service{repository: repository}
}

func (s *service) List(ctx context.Context) ([]Vehicle, error) {
	return s.repository.List(ctx)
}

func (s *service) GetByID(ctx context.Context, id string) (Vehicle, error) {
	if !identifier.IsUUID(id) {
		return Vehicle{}, ErrNotFound
	}

	return s.repository.GetByID(ctx, id)
}
