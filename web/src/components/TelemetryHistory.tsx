import { useMessages } from '../i18n';
import { formatNumberWithUnit, formatTimestamp } from '../utils/presentation';
import type { TelemetryRecord } from '../api/types';

type Props = {
  records: TelemetryRecord[];
  isLoading: boolean;
  title?: string;
  description?: string;
  emptyMessage?: string;
  loadingMessage?: string;
};

type MetricSummary = {
  label: string;
  value: number;
  previous?: number;
  unit: string;
};

function formatNumber(value: number, fractionDigits = 1): string {
  return value.toFixed(fractionDigits);
}

function formatDelta(current: number, previous?: number): string {
  if (previous === undefined) {
    return 'First sample';
  }

  const delta = current - previous;
  if (Math.abs(delta) < 0.05) {
    return 'No change';
  }

  return `${delta > 0 ? '+' : ''}${delta.toFixed(1)}`;
}

function deltaClass(current: number, previous?: number): string {
  if (previous === undefined || Math.abs(current - previous) < 0.05) {
    return 'trend-delta neutral';
  }

  return current > previous ? 'trend-delta upward' : 'trend-delta downward';
}

export function TelemetryHistory({
  records,
  isLoading,
  title = 'Telemetry history',
  description = 'Newest records for the selected vehicle.',
  emptyMessage = 'No telemetry records yet. Send demo telemetry for the selected device to fill this table.',
  loadingMessage,
}: Props) {
  const { common, structuredLabels } = useMessages();
  const initialLoadingMessage = loadingMessage ?? common.loadingTelemetryHistory;
  const latest = records[0];
  const previous = records[1];
  const summaries: MetricSummary[] = latest
    ? [
        {
          label: structuredLabels.engine_temperature,
          value: latest.engine_temperature,
          previous: previous?.engine_temperature,
          unit: '\u00b0C',
        },
        {
          label: structuredLabels.rpm,
          value: latest.rpm,
          previous: previous?.rpm,
          unit: 'rpm',
        },
        {
          label: structuredLabels.speed,
          value: latest.speed,
          previous: previous?.speed,
          unit: 'km/h',
        },
        {
          label: structuredLabels.fuel_level,
          value: latest.fuel_level,
          previous: previous?.fuel_level,
          unit: '%',
        },
      ]
    : [];

  return (
    <section className="panel telemetry-history">
      <div className="panel-header">
        <div>
          <h2>{title}</h2>
          <p className="muted">{description}</p>
        </div>
        {isLoading && <span className="badge">{common.refreshing}</span>}
      </div>

      {summaries.length > 0 && (
        <div className="trend-grid">
          {summaries.map((summary) => (
            <div className="trend-card" key={summary.label}>
              <span>{summary.label}</span>
              <strong>
                {formatNumberWithUnit(summary.value, summary.unit)}
              </strong>
              <small className={deltaClass(summary.value, summary.previous)}>
                {formatDelta(summary.value, summary.previous)}
              </small>
            </div>
          ))}
        </div>
      )}

      {isLoading && records.length === 0 ? (
        <p className="info-box">{initialLoadingMessage}</p>
      ) : records.length === 0 ? (
        <p className="empty-state">{emptyMessage}</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{common.measuredAt}</th>
                <th>Temp</th>
                <th>{structuredLabels.battery_voltage}</th>
                <th>{structuredLabels.vibration_level}</th>
                <th>{structuredLabels.rpm}</th>
                <th>{structuredLabels.speed}</th>
                <th>{structuredLabels.fuel_level}</th>
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr key={record.id}>
                  <td>{formatTimestamp(record.measured_at, common.notAvailable)}</td>
                  <td>{formatNumberWithUnit(record.engine_temperature, '\u00b0C')}</td>
                  <td>{formatNumber(record.battery_voltage)} V</td>
                  <td>{formatNumber(record.vibration_level)}</td>
                  <td>{record.rpm.toFixed(0)}</td>
                  <td>{formatNumber(record.speed)} km/h</td>
                  <td>{formatNumber(record.fuel_level)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
