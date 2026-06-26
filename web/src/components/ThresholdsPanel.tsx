import { useMessages } from '../i18n';
import { formatStructuredLabel } from '../utils/presentation';
import type { ThresholdRule } from '../api/types';

type Props = {
  thresholds: ThresholdRule[];
  isLoading: boolean;
  audience?: 'owner' | 'specialist';
};

export function ThresholdsPanel({
  thresholds,
  isLoading,
  audience = 'owner',
}: Props) {
  const { common, structuredLabels } = useMessages();
  const description =
    audience === 'specialist'
      ? 'Technical limits used for warning and critical alert evaluation. Thresholds are read-only in this foundation step; editing will be added later with a safer access model.'
      : 'Technical limits used for warning and critical alert evaluation. Vehicle owners can view them, but editing is reserved for future technical specialist and administrator workflows.';

  return (
    <section className="panel thresholds-panel">
      <div className="panel-header">
        <div>
          <h2>Monitoring thresholds</h2>
          <p className="muted">{description}</p>
        </div>
        {isLoading && <span className="badge">{common.refreshing}</span>}
      </div>

      {thresholds.length === 0 ? (
        <p className="empty-state">
          No thresholds are configured for this vehicle yet.
        </p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Metric</th>
                <th>Severity</th>
                <th>Value</th>
                <th>Rule type</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {thresholds.map((threshold) => (
                <tr key={`${threshold.id}-${threshold.severity}`}>
                  <td>{formatStructuredLabel(threshold.metric, common.notAvailable, structuredLabels)}</td>
                  <td>
                    <span className={`status-pill ${threshold.severity}`}>
                      {formatStructuredLabel(threshold.severity, common.notAvailable, structuredLabels)}
                    </span>
                  </td>
                  <td>
                    {formatValue(threshold.value)} {threshold.unit}
                  </td>
                  <td>{formatStructuredLabel(threshold.rule_type, common.notAvailable, structuredLabels)}</td>
                  <td>{threshold.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function formatValue(value: number): string {
  return Number.isInteger(value) ? value.toFixed(0) : value.toFixed(1);
}
