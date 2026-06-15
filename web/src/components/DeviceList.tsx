import type { Device } from '../api/types';

type Props = {
  devices: Device[];
};

export function DeviceList({ devices }: Props) {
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
                  <td>{device.name ?? '-'}</td>
                  <td>
                    <span className="badge">{device.status}</span>
                  </td>
                  <td>{formatDate(device.last_seen_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function formatDate(value: string | null) {
  if (!value) {
    return '-';
  }

  return new Date(value).toLocaleString();
}
