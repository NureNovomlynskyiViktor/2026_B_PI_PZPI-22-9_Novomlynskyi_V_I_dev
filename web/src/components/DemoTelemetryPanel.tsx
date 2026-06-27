import { useLocale } from '../i18n';
import { formatStructuredLabel, formatTelemetryMetricValue, type TelemetryMetricKey } from '../utils/presentation';
import { useMemo, useState } from 'react';
import { api } from '../api/client';
import type {
  Device,
  TelemetryIngestionRequest,
  TelemetryIngestionResponse,
} from '../api/types';

type Props = {
  devices: Device[];
  selectedDeviceUID: string | null;
  onSelectDevice: (deviceUID: string) => void;
  onSubmitted: (result: TelemetryIngestionResponse) => Promise<void>;
};

const baseTelemetry: TelemetryIngestionRequest = {
  engine_temperature: 96.5,
  battery_voltage: 13.6,
  vibration_level: 2.1,
  rpm: 2600,
  speed: 72,
  fuel_level: 63.5,
};

export function DemoTelemetryPanel({
  devices,
  selectedDeviceUID,
  onSelectDevice,
  onSubmitted,
}: Props) {
  const { locale, messages } = useLocale();
  const [payload, setPayload] =
    useState<TelemetryIngestionRequest>(baseTelemetry);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedDevice = useMemo(
    () =>
      devices.find((device) => device.device_uid === selectedDeviceUID) ?? null,
    [devices, selectedDeviceUID],
  );

  function handleRandomize() {
    setPayload(generateDemoTelemetry());
    setMessage(null);
    setError(null);
  }

  async function handleSubmit() {
    if (!selectedDevice) {
      setError('Select a device before sending telemetry');
      return;
    }

    setIsSubmitting(true);
    setMessage(null);
    setError(null);

    try {
      const result = await api.ingestTelemetry(selectedDevice.device_uid, payload);
      await onSubmitted(result);
      setMessage(
        `Telemetry saved as record #${result.telemetry.id}. Overall result: ${result.overall_result}. Created alerts: ${result.created_alerts.length}. Existing alerts: ${result.existing_alerts.length}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send telemetry');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="panel demo-telemetry">
      <div className="panel-header">
        <div>
          <h2>Send demo telemetry</h2>
          <p className="muted">
            Simulates an ESP32 telemetry message through the REST ingestion
            endpoint.
          </p>
        </div>
      </div>

      {devices.length === 0 ? (
        <p className="empty-state">
          Create a device for the selected vehicle before sending demo telemetry.
        </p>
      ) : (
        <>
          <label className="select-label">
            Selected device
            <select
              value={selectedDeviceUID ?? ''}
              onChange={(event) => onSelectDevice(event.target.value)}
            >
              {devices.map((device) => (
                <option key={device.id} value={device.device_uid}>
                  {device.device_uid} {device.name ? `- ${device.name}` : ''}
                </option>
              ))}
            </select>
          </label>

          <div className="metric-grid compact">
            {Object.entries(payload).map(([key, value]) => (
              <div className="metric-card" key={key}>
                <span>{formatMetricName(key, messages.structuredLabels, locale)}</span>
                <strong>{formatDemoMetricValue(key, value, locale)}</strong>
              </div>
            ))}
          </div>

          <div className="button-row">
            <button
              className="secondary-button"
              type="button"
              onClick={handleRandomize}
              disabled={isSubmitting}
            >
              Randomize telemetry
            </button>
            <button
              className="primary-button"
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting || !selectedDevice}
            >
              {isSubmitting ? 'Sending...' : 'Send demo telemetry'}
            </button>
          </div>

          {message && <div className="success-box">{message}</div>}
          {error && <div className="error-box inline">{error}</div>}
        </>
      )}
    </section>
  );
}

function generateDemoTelemetry(): TelemetryIngestionRequest {
  return {
    engine_temperature: randomFloat(88, 106, 1),
    battery_voltage: randomFloat(12.1, 14.2, 1),
    vibration_level: randomFloat(1.2, 4.5, 1),
    rpm: randomInteger(1800, 3600),
    speed: randomFloat(35, 110, 1),
    fuel_level: randomFloat(20, 95, 1),
  };
}

function randomFloat(min: number, max: number, digits: number) {
  const value = Math.random() * (max - min) + min;
  return Number(value.toFixed(digits));
}

function randomInteger(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function isTelemetryMetricKey(value: string): value is TelemetryMetricKey {
  return (
    value === 'engine_temperature' ||
    value === 'battery_voltage' ||
    value === 'vibration_level' ||
    value === 'rpm' ||
    value === 'speed' ||
    value === 'fuel_level'
  );
}

function formatDemoMetricValue(key: string, value: number, locale: 'en' | 'uk') {
  return isTelemetryMetricKey(key)
    ? formatTelemetryMetricValue(key, value, locale)
    : value.toString();
}

function formatMetricName(value: string, labels: Partial<Record<string, string>>, locale: 'en' | 'uk') {
  return formatStructuredLabel(value, value, labels, locale);
}
