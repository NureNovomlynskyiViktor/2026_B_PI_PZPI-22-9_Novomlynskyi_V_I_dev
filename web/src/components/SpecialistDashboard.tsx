import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import type { ThresholdRule, User, Vehicle, VehicleStatus } from '../api/types';
import { StatusPanel } from './StatusPanel';
import { ThresholdsPanel } from './ThresholdsPanel';
import { VehicleList } from './VehicleList';

type Props = {
  token: string;
  user: User;
  onLogout: () => void;
};

export function SpecialistDashboard({ token, user, onLogout }: Props) {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedVehicleID, setSelectedVehicleID] = useState<string | null>(null);
  const [status, setStatus] = useState<VehicleStatus | null>(null);
  const [thresholds, setThresholds] = useState<ThresholdRule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingVehicle, setIsLoadingVehicle] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedVehicle = useMemo(
    () => vehicles.find((vehicle) => vehicle.id === selectedVehicleID) ?? null,
    [vehicles, selectedVehicleID],
  );

  const loadSelectedVehicle = useCallback(
    async (vehicleID: string) => {
      setIsLoadingVehicle(true);
      setError(null);

      try {
        const [nextStatus, nextThresholds] = await Promise.all([
          api.getSpecialistVehicleStatus(token, vehicleID),
          api.listSpecialistVehicleThresholds(token, vehicleID),
        ]);
        setStatus(nextStatus);
        setThresholds(nextThresholds);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load vehicle');
      } finally {
        setIsLoadingVehicle(false);
      }
    },
    [token],
  );

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const assignedVehicles = await api.listSpecialistVehicles(token);
      setVehicles(assignedVehicles);
      const nextVehicleID = selectedVehicleID ?? assignedVehicles[0]?.id ?? null;
      setSelectedVehicleID(nextVehicleID);
      if (nextVehicleID) {
        await loadSelectedVehicle(nextVehicleID);
      } else {
        setStatus(null);
        setThresholds([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setIsLoading(false);
    }
  }, [loadSelectedVehicle, selectedVehicleID, token]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  function handleSelectVehicle(vehicleID: string) {
    setSelectedVehicleID(vehicleID);
    setStatus(null);
    setThresholds([]);
    void loadSelectedVehicle(vehicleID);
  }

  return (
    <main className="dashboard">
      <header className="topbar">
        <div>
          <p className="eyebrow">Autonexis specialist workspace</p>
          <h1>Assigned vehicle diagnostics</h1>
        </div>
        <div className="user-card">
          <span>{user.email}</span>
          <strong>{user.role}</strong>
          <button className="secondary-button" type="button" onClick={onLogout}>
            Logout
          </button>
        </div>
      </header>

      {error && <div className="error-box">{error}</div>}
      {isLoading && <div className="info-box">Loading assigned vehicles...</div>}

      <section className="dashboard-grid">
        <aside className="side-column">
          <section className="panel">
            <h2>Specialist access</h2>
            <p className="muted">
              You can view only vehicles assigned by their owners. Thresholds
              are read-only in this step.
            </p>
          </section>
          <VehicleList
            vehicles={vehicles}
            selectedVehicleID={selectedVehicleID}
            onSelect={handleSelectVehicle}
          />
        </aside>

        <section className="main-column">
          <div className="panel selected-vehicle">
            <div>
              <h2>Selected vehicle</h2>
              {selectedVehicle ? (
                <p>
                  {selectedVehicle.brand} {selectedVehicle.model} -{' '}
                  {selectedVehicle.vin ?? 'VIN not set'}
                </p>
              ) : (
                <p className="muted">
                  No assigned vehicle selected. Ask a vehicle owner to assign
                  you to a vehicle for diagnostics.
                </p>
              )}
            </div>
            <button
              className="secondary-button"
              type="button"
              onClick={() => void loadDashboard()}
            >
              Manual refresh
            </button>
          </div>

          <StatusPanel status={status} isLoading={isLoadingVehicle} />
          <ThresholdsPanel
            thresholds={thresholds}
            isLoading={isLoadingVehicle}
            audience="specialist"
          />
        </section>
      </section>
    </main>
  );
}
