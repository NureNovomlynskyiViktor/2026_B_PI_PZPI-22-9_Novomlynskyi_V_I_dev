import type { Alert } from '../api/types';

type Props = {
  alerts: Alert[];
  isLoading: boolean;
  resolvingAlertID: string | null;
  onResolve: (alertID: string) => Promise<void>;
};

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'short',
  timeStyle: 'medium',
});

export function ActiveAlertsPanel({
  alerts,
  isLoading,
  resolvingAlertID,
  onResolve,
}: Props) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>Active alerts</h2>
          <p className="muted">
            Owner-protected alert lifecycle for the selected vehicle.
          </p>
        </div>
        {isLoading && <span className="badge">Refreshing</span>}
      </div>

      {alerts.length === 0 ? (
        <p className="empty-state">No active alerts for this vehicle.</p>
      ) : (
        <div className="list-stack">
          {alerts.map((alert) => (
            <article className="alert-card" key={alert.id}>
              <div>
                <div className="alert-title-row">
                  <strong>{alert.type}</strong>
                  <span className={`status-pill ${alert.severity}`}>
                    {alert.severity}
                  </span>
                </div>
                <p>{alert.message}</p>
                {alert.recommendation && <small>{alert.recommendation}</small>}
                <small>
                  Created at {dateFormatter.format(new Date(alert.created_at))}
                </small>
              </div>
              <button
                className="secondary-button"
                type="button"
                disabled={resolvingAlertID === alert.id}
                onClick={() => void onResolve(alert.id)}
              >
                {resolvingAlertID === alert.id ? 'Resolving...' : 'Resolve'}
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
