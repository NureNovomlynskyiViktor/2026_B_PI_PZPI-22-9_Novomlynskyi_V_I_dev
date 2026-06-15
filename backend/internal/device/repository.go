package device

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
)

var ErrNotFound = errors.New("device not found")

type Repository interface {
	List(ctx context.Context) ([]Device, error)
	GetByID(ctx context.Context, id string) (Device, error)
	GetByUID(ctx context.Context, deviceUID string) (Device, error)
	GetByVehicleID(ctx context.Context, vehicleID string) (Device, error)
}

type PostgresRepository struct {
	db *sql.DB
}

func NewPostgresRepository(db *sql.DB) *PostgresRepository {
	return &PostgresRepository{db: db}
}

func (r *PostgresRepository) List(ctx context.Context) ([]Device, error) {
	const query = `
		SELECT
			id,
			vehicle_id,
			device_uid,
			name,
			status,
			last_seen_at,
			created_at,
			updated_at
		FROM devices
		ORDER BY created_at DESC, id
	`

	rows, err := r.db.QueryContext(ctx, query)
	if err != nil {
		return nil, fmt.Errorf("query devices: %w", err)
	}
	defer rows.Close()

	devices := make([]Device, 0)
	for rows.Next() {
		item, err := scanDevice(rows)
		if err != nil {
			return nil, fmt.Errorf("scan device: %w", err)
		}
		devices = append(devices, item)
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate devices: %w", err)
	}

	return devices, nil
}

func (r *PostgresRepository) GetByID(ctx context.Context, id string) (Device, error) {
	const query = `
		SELECT
			id,
			vehicle_id,
			device_uid,
			name,
			status,
			last_seen_at,
			created_at,
			updated_at
		FROM devices
		WHERE id = $1
	`

	item, err := scanDevice(r.db.QueryRowContext(ctx, query, id))
	if errors.Is(err, sql.ErrNoRows) {
		return Device{}, ErrNotFound
	}
	if err != nil {
		return Device{}, fmt.Errorf("query device by ID: %w", err)
	}

	return item, nil
}

func (r *PostgresRepository) GetByUID(
	ctx context.Context,
	deviceUID string,
) (Device, error) {
	const query = `
		SELECT
			id,
			vehicle_id,
			device_uid,
			name,
			status,
			last_seen_at,
			created_at,
			updated_at
		FROM devices
		WHERE device_uid = $1
	`

	item, err := scanDevice(r.db.QueryRowContext(ctx, query, deviceUID))
	if errors.Is(err, sql.ErrNoRows) {
		return Device{}, ErrNotFound
	}
	if err != nil {
		return Device{}, fmt.Errorf("query device by UID: %w", err)
	}

	return item, nil
}

func (r *PostgresRepository) GetByVehicleID(
	ctx context.Context,
	vehicleID string,
) (Device, error) {
	const query = `
		SELECT
			id,
			vehicle_id,
			device_uid,
			name,
			status,
			last_seen_at,
			created_at,
			updated_at
		FROM devices
		WHERE vehicle_id = $1
		ORDER BY created_at DESC, id
		LIMIT 1
	`

	item, err := scanDevice(r.db.QueryRowContext(ctx, query, vehicleID))
	if errors.Is(err, sql.ErrNoRows) {
		return Device{}, ErrNotFound
	}
	if err != nil {
		return Device{}, fmt.Errorf("query device by vehicle ID: %w", err)
	}

	return item, nil
}

type scanner interface {
	Scan(dest ...any) error
}

func scanDevice(row scanner) (Device, error) {
	var (
		item       Device
		name       sql.NullString
		lastSeenAt sql.NullTime
	)

	if err := row.Scan(
		&item.ID,
		&item.VehicleID,
		&item.DeviceUID,
		&name,
		&item.Status,
		&lastSeenAt,
		&item.CreatedAt,
		&item.UpdatedAt,
	); err != nil {
		return Device{}, err
	}

	if name.Valid {
		item.Name = &name.String
	}
	if lastSeenAt.Valid {
		value := lastSeenAt.Time
		item.LastSeenAt = &value
	}

	return item, nil
}
