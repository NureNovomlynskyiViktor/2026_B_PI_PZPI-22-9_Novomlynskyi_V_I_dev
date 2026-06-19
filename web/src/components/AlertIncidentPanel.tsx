import type { ReactNode } from 'react';
import type { Alert } from '../api/types';

type AlertIncidentPanelProps = {
  title: string;
  description: string;
  alerts: Alert[];
  emptyMessage: string;
  isLoading: boolean;
  isRefreshing?: boolean;
  actionLabel?: string;
  actingAlertID?: string | null;
  onAction?: (alertID: string) => void;
  clearedNote?: string;
  renderAction?: (alert: Alert) => ReactNode;
  renderExtra?: (alert: Alert) => ReactNode;
};

const alertDateFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'short',
  timeStyle: 'medium',
});

const alertParameterLabels: Record<string, string> = {
  engine_temperature: 'Engine temperature',
  battery_voltage: 'Battery voltage',
  vibration_level: 'Vibration level',
  rpm: 'RPM',
  speed: 'Speed',
  fuel_level: 'Fuel level',
};

const knownAlertStatuses = new Set(['active', 'cleared', 'resolved']);

export function formatAlertParameter(parameter: string) {
  return (
    alertParameterLabels[parameter] ??
    parameter
      .split('_')
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ')
  );
}

export function formatAlertTimestamp(timestamp: string | null) {
  if (!timestamp) {
    return 'not recorded';
  }

  return alertDateFormatter.format(new Date(timestamp));
}

function formatLabel(value: string | null) {
  if (!value) {
    return 'not reported';
  }

  return value.replace(/_/g, ' ');
}

function statusClass(status: string) {
  return knownAlertStatuses.has(status) ? status : 'unknown';
}

export function splitAlertsByLifecycle(alerts: Alert[]) {
  return {
    activeAlerts: alerts.filter((alert) => alert.status === 'active'),
    clearedAlerts: alerts.filter((alert) => alert.status === 'cleared'),
    resolvedAlerts: alerts.filter((alert) => alert.status === 'resolved'),
    otherAlerts: alerts.filter((alert) => !knownAlertStatuses.has(alert.status)),
  };
}

export function AlertIncidentPanel({
  title,
  description,
  alerts,
  emptyMessage,
  isLoading,
  isRefreshing = false,
  actionLabel,
  actingAlertID = null,
  onAction,
  clearedNote = 'Telemetry has stabilized, but the underlying cause has not been confirmed as repaired. Technical inspection is still recommended.',
  renderAction,
  renderExtra,
}: AlertIncidentPanelProps) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>{title}</h2>
          <p className="muted">{description}</p>
        </div>
        {isRefreshing && <span className="badge">Refreshing</span>}
      </div>

      {isLoading && alerts.length === 0 ? (
        <p className="info-box">Loading incidents...</p>
      ) : alerts.length === 0 ? (
        <p className="empty-state">{emptyMessage}</p>
      ) : (
        <div className="list-stack">
          {alerts.map((alert) => (
            <article className="alert-card" key={alert.id}>
              <div>
                <div className="alert-title-row">
                  <strong>{formatAlertParameter(alert.type)}</strong>
                  <span className={`alert-status-pill ${statusClass(alert.status)}`}>
                    {formatLabel(alert.status)}
                  </span>
                  <span className={`status-pill ${alert.severity}`}>
                    max {formatLabel(alert.severity)}
                  </span>
                  {alert.status === 'active' && (
                    <span
                      className={`status-pill ${
                        alert.current_severity ?? 'unknown'
                      }`}
                    >
                      current {formatLabel(alert.current_severity)}
                    </span>
                  )}
                </div>

                <div className="alert-meta-grid">
                  <span>
                    Occurrences
                    <strong>{alert.occurrence_count}</strong>
                  </span>
                  <span>
                    Created
                    <strong>{formatAlertTimestamp(alert.created_at)}</strong>
                  </span>
                  {alert.last_triggered_at && (
                    <span>
                      Last triggered
                      <strong>
                        {formatAlertTimestamp(alert.last_triggered_at)}
                      </strong>
                    </span>
                  )}
                  {alert.cleared_at && (
                    <span>
                      Cleared
                      <strong>{formatAlertTimestamp(alert.cleared_at)}</strong>
                    </span>
                  )}
                  {alert.resolved_at && (
                    <span>
                      Resolved
                      <strong>{formatAlertTimestamp(alert.resolved_at)}</strong>
                    </span>
                  )}
                </div>

                <p>{alert.message}</p>
                {alert.recommendation && <small>{alert.recommendation}</small>}

                {alert.recovery_streak > 0 && (
                  <div className="alert-stabilization">
                    Stabilization progress: {alert.recovery_streak} consecutive
                    recovery sample{alert.recovery_streak === 1 ? '' : 's'}.
                  </div>
                )}

                {alert.status === 'cleared' && (
                  <div className="alert-cleared-note">
                    {clearedNote}
                  </div>
                )}

                {alert.status === 'resolved' && alert.resolved_by_user_id && (
                  <div className="alert-resolution-note">
                    Resolved by technical specialist
                  </div>
                )}

                {alert.status === 'resolved' && alert.resolution_note && (
                  <div className="alert-resolution-note">
                    <strong>Resolution note:</strong> {alert.resolution_note}
                  </div>
                )}

                {renderExtra?.(alert)}
              </div>

              {renderAction?.(alert)}

              {onAction && actionLabel && (
                <button
                  className="secondary-button"
                  disabled={actingAlertID === alert.id}
                  type="button"
                  onClick={() => onAction(alert.id)}
                >
                  {actingAlertID === alert.id ? 'Saving...' : actionLabel}
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
