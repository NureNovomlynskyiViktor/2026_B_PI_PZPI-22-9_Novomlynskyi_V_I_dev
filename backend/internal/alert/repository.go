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
	ResolveByID(ctx context.Context, id string) (Alert, error)
}

type PostgresRepository struct {
	db *sql.DB
}

type NewAlert struct {
	VehicleID         string
	TelemetryRecordID int64
	Type              string
	Severity          string
	Message           string
	Recommendation    string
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

func (r *PostgresRepository) ResolveByID(
	ctx context.Context,
	id string,
) (Alert, error) {
	const query = `
		UPDATE alerts
		SET
			status = 'resolved',
			resolved_at = COALESCE(resolved_at, NOW())
		WHERE id = $1
		RETURNING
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
	`

	item, err := scanAlert(r.db.QueryRowContext(ctx, query, id))
	if errors.Is(err, sql.ErrNoRows) {
		return Alert{}, ErrNotFound
	}
	if err != nil {
		return Alert{}, fmt.Errorf("resolve alert by ID: %w", err)
	}

	return item, nil
}

func (r *PostgresRepository) CreateOrGetActive(
	ctx context.Context,
	input NewAlert,
) (Alert, bool, error) {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return Alert{}, false, fmt.Errorf("begin alert transaction: %w", err)
	}
	defer func() {
		_ = tx.Rollback()
	}()

	lockKey := input.VehicleID + ":" + input.Type + ":" + input.Severity
	if _, err := tx.ExecContext(
		ctx,
		`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`,
		lockKey,
	); err != nil {
		return Alert{}, false, fmt.Errorf("lock equivalent alert: %w", err)
	}

	const existingQuery = `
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
		  AND type = $2
		  AND severity = $3
		  AND status = 'active'
		ORDER BY created_at DESC, id
		LIMIT 1
	`

	existing, err := scanAlert(
		tx.QueryRowContext(
			ctx,
			existingQuery,
			input.VehicleID,
			input.Type,
			input.Severity,
		),
	)
	if err == nil {
		if err := tx.Commit(); err != nil {
			return Alert{}, false, fmt.Errorf("commit existing alert lookup: %w", err)
		}
		return existing, false, nil
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return Alert{}, false, fmt.Errorf("query equivalent active alert: %w", err)
	}

	const insertQuery = `
		INSERT INTO alerts (
			vehicle_id,
			telemetry_record_id,
			type,
			severity,
			status,
			message,
			recommendation
		)
		VALUES ($1, $2, $3, $4, 'active', $5, $6)
		RETURNING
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
	`

	created, err := scanAlert(
		tx.QueryRowContext(
			ctx,
			insertQuery,
			input.VehicleID,
			input.TelemetryRecordID,
			input.Type,
			input.Severity,
			input.Message,
			input.Recommendation,
		),
	)
	if err != nil {
		return Alert{}, false, fmt.Errorf("insert alert: %w", err)
	}

	if err := tx.Commit(); err != nil {
		return Alert{}, false, fmt.Errorf("commit alert: %w", err)
	}

	return created, true, nil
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
