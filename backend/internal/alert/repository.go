package alert

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
)

var ErrNotFound = errors.New("alert not found")

type Repository interface {
	ListByVehicle(ctx context.Context, vehicleID string, limit int) ([]Alert, error)
	ListActiveByVehicle(ctx context.Context, vehicleID string) ([]Alert, error)
	GetByID(ctx context.Context, id string) (Alert, error)
}

type PostgresRepository struct {
	db *sql.DB
}

func NewPostgresRepository(db *sql.DB) *PostgresRepository {
	return &PostgresRepository{db: db}
}

func (r *PostgresRepository) ListByVehicle(
	ctx context.Context,
	vehicleID string,
	limit int,
) ([]Alert, error) {
	const query = `
		SELECT
			id,
			vehicle_id,
			telemetry_record_id,
			type,
			severity,
			status,
			message,
			recommendation,
			created_at,
			resolved_at
		FROM alerts
		WHERE vehicle_id = $1
		ORDER BY created_at DESC, id
		LIMIT $2
	`

	return queryAlerts(ctx, r.db, query, vehicleID, limit)
}

func (r *PostgresRepository) ListActiveByVehicle(
	ctx context.Context,
	vehicleID string,
) ([]Alert, error) {
	const query = `
		SELECT
			id,
			vehicle_id,
			telemetry_record_id,
			type,
			severity,
			status,
			message,
			recommendation,
			created_at,
			resolved_at
		FROM alerts
		WHERE vehicle_id = $1
		  AND status = 'active'
		ORDER BY created_at DESC, id
	`

	return queryAlerts(ctx, r.db, query, vehicleID)
}

func (r *PostgresRepository) GetByID(ctx context.Context, id string) (Alert, error) {
	const query = `
		SELECT
			id,
			vehicle_id,
			telemetry_record_id,
			type,
			severity,
			status,
			message,
			recommendation,
			created_at,
			resolved_at
		FROM alerts
		WHERE id = $1
	`

	item, err := scanAlert(r.db.QueryRowContext(ctx, query, id))
	if errors.Is(err, sql.ErrNoRows) {
		return Alert{}, ErrNotFound
	}
	if err != nil {
		return Alert{}, fmt.Errorf("query alert by ID: %w", err)
	}

	return item, nil
}

type queryer interface {
	QueryContext(ctx context.Context, query string, args ...any) (*sql.Rows, error)
}

func queryAlerts(
	ctx context.Context,
	db queryer,
	query string,
	args ...any,
) ([]Alert, error) {
	rows, err := db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("query alerts: %w", err)
	}
	defer rows.Close()

	alerts := make([]Alert, 0)
	for rows.Next() {
		item, err := scanAlert(rows)
		if err != nil {
			return nil, fmt.Errorf("scan alert: %w", err)
		}
		alerts = append(alerts, item)
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate alerts: %w", err)
	}

	return alerts, nil
}

type scanner interface {
	Scan(dest ...any) error
}

func scanAlert(row scanner) (Alert, error) {
	var (
		item           Alert
		recommendation sql.NullString
		resolvedAt     sql.NullTime
	)

	if err := row.Scan(
		&item.ID,
		&item.VehicleID,
		&item.TelemetryRecordID,
		&item.Type,
		&item.Severity,
		&item.Status,
		&item.Message,
		&recommendation,
		&item.CreatedAt,
		&resolvedAt,
	); err != nil {
		return Alert{}, err
	}

	if recommendation.Valid {
		item.Recommendation = &recommendation.String
	}
	if resolvedAt.Valid {
		value := resolvedAt.Time
		item.ResolvedAt = &value
	}

	return item, nil
}
