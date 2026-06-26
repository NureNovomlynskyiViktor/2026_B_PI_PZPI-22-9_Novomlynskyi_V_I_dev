import { useMessages } from '../i18n';
import { formatStructuredLabel, formatTimestamp } from '../utils/presentation';
import type { Device } from '../api/types';

type Props = {
  devices: Device[];
};

export function DeviceList({ devices }: Props) {
  const { common, structuredLabels } = useMessages();
  return (
    <section className="panel">
      <h2>Assigned devices</h2>
      {devices.length === 0 ? (
        <p className="empty-state">No devices assigned to this vehicle yet.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Device UID</th>
                <th>Name</th>
                <th>Status</th>
                <th>Last seen</th>
              </tr>
            </thead>
            <tbody>
              {devices.map((device) => (
                <tr key={device.id}>
                  <td>{device.device_uid}</td>
                  <td>{device.name ?? common.notSet}</td>
                  <td>
                    <span className="badge">{formatStructuredLabel(device.status, common.notAvailable, structuredLabels)}</span>
                  </td>
                  <td>{formatTimestamp(device.last_seen_at, common.notAvailable)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
