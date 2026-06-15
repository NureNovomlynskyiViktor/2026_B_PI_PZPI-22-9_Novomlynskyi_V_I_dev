import type { TelemetryRecord, VehicleStatus } from '../api/types';

type Props = {
  status: VehicleStatus | null;
  isLoading: boolean;
};

export function StatusPanel({ status, isLoading }: Props) {
  if (isLoading && !status) {
    return (
      <section className="panel">
        <h2>Vehicle status</h2>
        <p className="muted">Loading status...</p>
      </section>
    );
  }

  if (!status) {
    return (
      <section className="panel">
        <h2>Vehicle status</h2>
        <p className="empty-state">Select a vehicle to load its status.</p>
      </section>
    );
  }

  return (
    <section className="panel status-panel">
      <div className="panel-header">
        <div>
          <h2>Vehicle status</h2>
          <p className="muted">
            {status.vehicle.brand} {status.vehicle.model} ·{' '}
            {status.vehicle.license_plate ?? 'No plate'}
          </p>
        </div>
        <span className={`status-pill ${status.overall_status}`}>
          {status.overall_status}
        </span>
      </div>

      <TelemetryGrid telemetry={status.latest_telemetry} />

      <h3>Active alerts</h3>
      {status.active_alerts.length === 0 ? (
        <p className="empty-state">No active alerts for this vehicle.</p>
      ) : (
        <div className="list-stack">
          {status.active_alerts.map((alert) => (
            <article className="alert-card" key={alert.id}>
              <div>
                <strong>{alert.type}</strong>
                <p>{alert.message}</p>
                {alert.recommendation && <small>{alert.recommendation}</small>}
              </div>
              <span className={`status-pill ${alert.severity}`}>
                {alert.severity}
              </span>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function TelemetryGrid({ telemetry }: { telemetry: TelemetryRecord | null }) {
  if (!telemetry) {
    return <p className="empty-state">No telemetry records for this vehicle yet.</p>;
  }

  const items = [
    ['Engine temperature', `${telemetry.engine_temperature} C`],
    ['Battery voltage', `${telemetry.battery_voltage} V`],
    ['Vibration level', telemetry.vibration_level.toString()],
    ['RPM', telemetry.rpm.toString()],
    ['Speed', `${telemetry.speed} km/h`],
    ['Fuel level', `${telemetry.fuel_level}%`],
  ];

  return (
    <div>
      <p className="muted">
        Measured at {new Date(telemetry.measured_at).toLocaleString()}
      </p>
      <div className="metric-grid">
        {items.map(([label, value]) => (
          <div className="metric-card" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
