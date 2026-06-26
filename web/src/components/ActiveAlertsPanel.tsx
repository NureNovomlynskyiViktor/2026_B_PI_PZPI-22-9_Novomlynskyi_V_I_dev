import { useMessages } from '../i18n';
import { formatStructuredLabel, formatTimestamp } from '../utils/presentation';
import type { Alert } from '../api/types';

type Props = {
  alerts: Alert[];
  isLoading: boolean;
  resolvingAlertID: string | null;
  onResolve: (alertID: string) => Promise<void>;
};

export function ActiveAlertsPanel({
  alerts,
  isLoading,
  resolvingAlertID,
  onResolve,
}: Props) {
  const { common, structuredLabels } = useMessages();

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>Active alerts</h2>
          <p className="muted">
            Owner-protected alert lifecycle for the selected vehicle.
          </p>
        </div>
        {isLoading && <span className="badge">{common.refreshing}</span>}
      </div>

      {alerts.length === 0 ? (
        <p className="empty-state">No active alerts for this vehicle.</p>
      ) : (
        <div className="list-stack">
          {alerts.map((alert) => (
            <article className="alert-card" key={alert.id}>
              <div>
                <div className="alert-title-row">
                  <strong>{formatStructuredLabel(alert.type, common.notAvailable, structuredLabels)}</strong>
                  <span className={`status-pill ${alert.severity}`}>
                    {formatStructuredLabel(alert.severity, common.notAvailable, structuredLabels)}
                  </span>
                </div>
                <p>{alert.message}</p>
                {alert.recommendation && <small>{alert.recommendation}</small>}
                <small>
                  {common.created} {formatTimestamp(alert.created_at, common.notAvailable)}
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
