package alert

import "time"

type Alert struct {
	ID                string     `json:"id"`
	VehicleID         string     `json:"vehicle_id"`
	TelemetryRecordID int64      `json:"telemetry_record_id"`
	Type              string     `json:"type"`
	Severity          string     `json:"severity"`
	Status            string     `json:"status"`
	Message           string     `json:"message"`
	Recommendation    *string    `json:"recommendation"`
	CreatedAt         time.Time  `json:"created_at"`
	ResolvedAt        *time.Time `json:"resolved_at"`
}
