import type { Vehicle } from '../api/types';

type Props = {
  vehicles: Vehicle[];
  selectedVehicleID: string | null;
  onSelect: (vehicleID: string) => void;
};

export function VehicleList({ vehicles, selectedVehicleID, onSelect }: Props) {
  return (
    <section className="panel">
      <h2>My vehicles</h2>
      {vehicles.length === 0 ? (
        <p className="empty-state">No vehicles yet. Create the first one.</p>
      ) : (
        <div className="list-stack">
          {vehicles.map((vehicle) => (
            <button
              className={
                selectedVehicleID === vehicle.id
                  ? 'list-item selected'
                  : 'list-item'
              }
              key={vehicle.id}
              type="button"
              onClick={() => onSelect(vehicle.id)}
            >
              <span>
                <strong>
                  {vehicle.brand} {vehicle.model}
                </strong>
                <small>{vehicle.vin ?? 'VIN not set'}</small>
              </span>
              <span className="badge">{vehicle.license_plate ?? 'No plate'}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
