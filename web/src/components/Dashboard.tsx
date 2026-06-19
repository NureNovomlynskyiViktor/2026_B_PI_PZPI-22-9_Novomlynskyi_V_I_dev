import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import type {
  Alert,
  CreateDeviceRequest,
  CreateVehicleRequest,
  Device,
  SpecialistAssignment,
  TelemetryIngestionResponse,
  TelemetryRecord,
  ThresholdRule,
  User,
  Vehicle,
  VehicleStatus,
} from '../api/types';
import {
  AlertIncidentPanel,
  formatAlertParameter,
  splitAlertsByLifecycle,
} from './AlertIncidentPanel';
import { DemoTelemetryPanel } from './DemoTelemetryPanel';
import { DeviceForm } from './DeviceForm';
import { DeviceList } from './DeviceList';
import { SpecialistsPanel } from './SpecialistsPanel';
import { StatusPanel } from './StatusPanel';
import { TelemetryHistory } from './TelemetryHistory';
import { ThresholdsPanel } from './ThresholdsPanel';
import { VehicleForm } from './VehicleForm';
import { VehicleList } from './VehicleList';

type Props = {
  token: string;
  onLogout: () => void;
};

export function Dashboard({ token, onLogout }: Props) {
  const [user, setUser] = useState<User | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedVehicleID, setSelectedVehicleID] = useState<string | null>(null);
  const [vehicleStatus, setVehicleStatus] = useState<VehicleStatus | null>(null);
  const [vehicleDevices, setVehicleDevices] = useState<Device[]>([]);
  const [telemetryHistory, setTelemetryHistory] = useState<TelemetryRecord[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [thresholds, setThresholds] = useState<ThresholdRule[]>([]);
  const [specialists, setSpecialists] = useState<SpecialistAssignment[]>([]);
  const [selectedDeviceUID, setSelectedDeviceUID] = useState<string | null>(null);
  const [allDevices, setAllDevices] = useState<Device[]>([]);
  const [isLoadingDashboard, setIsLoadingDashboard] = useState(true);
  const [isRefreshingStatus, setIsRefreshingStatus] = useState(false);
  const [isLoadingTelemetryHistory, setIsLoadingTelemetryHistory] = useState(false);
  const [isLoadingAlerts, setIsLoadingAlerts] = useState(false);
  const [isLoadingThresholds, setIsLoadingThresholds] = useState(false);
  const [isLoadingSpecialists, setIsLoadingSpecialists] = useState(false);
  const [isAssigningSpecialist, setIsAssigningSpecialist] = useState(false);
  const [removingSpecialistID, setRemovingSpecialistID] = useState<string | null>(null);
  const [resolvingAlertID, setResolvingAlertID] = useState<string | null>(null);
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [alertError, setAlertError] = useState<string | null>(null);
  const [specialistMessage, setSpecialistMessage] = useState<string | null>(null);
  const [specialistError, setSpecialistError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedVehicle = useMemo(
    () => vehicles.find((vehicle) => vehicle.id === selectedVehicleID) ?? null,
    [vehicles, selectedVehicleID],
  );
  const { activeAlerts, clearedAlerts, resolvedAlerts, otherAlerts } = useMemo(
    () => splitAlertsByLifecycle(alerts),
    [alerts],
  );

  const loadSelectedVehicle = useCallback(
    async (vehicleID: string, showLoading = true) => {
      if (showLoading) {
        setIsRefreshingStatus(true);
        setIsLoadingTelemetryHistory(true);
        setIsLoadingAlerts(true);
        setIsLoadingThresholds(true);
        setIsLoadingSpecialists(true);
      }

      try {
        const [status, devices, history, alerts, thresholdRules, assignments] = await Promise.all([
          api.getVehicleStatus(token, vehicleID),
          api.listVehicleDevices(token, vehicleID),
          api.listVehicleTelemetry(token, vehicleID, 50),
          api.listVehicleAlerts(token, vehicleID, 50),
          api.listVehicleThresholds(token, vehicleID),
          api.listVehicleSpecialists(token, vehicleID),
        ]);
        setVehicleStatus(status);
        setVehicleDevices(devices);
        setTelemetryHistory(history);
        setAlerts(alerts);
        setThresholds(thresholdRules);
        setSpecialists(assignments);
        setSelectedDeviceUID((current) => {
          if (current && devices.some((device) => device.device_uid === current)) {
            return current;
          }

          return devices[0]?.device_uid ?? null;
        });
      } finally {
        if (showLoading) {
          setIsRefreshingStatus(false);
          setIsLoadingTelemetryHistory(false);
          setIsLoadingAlerts(false);
          setIsLoadingThresholds(false);
          setIsLoadingSpecialists(false);
        }
      }
    },
    [token],
  );

  const loadDashboard = useCallback(async () => {
    setIsLoadingDashboard(true);
    setError(null);

    try {
      const [currentUser, ownedVehicles, ownedDevices] = await Promise.all([
        api.me(token),
        api.listVehicles(token),
        api.listDevices(token),
      ]);

      setUser(currentUser);
      setVehicles(ownedVehicles);
      setAllDevices(ownedDevices);

      const nextVehicleID = selectedVehicleID ?? ownedVehicles[0]?.id ?? null;
      setSelectedVehicleID(nextVehicleID);

      if (nextVehicleID) {
        await loadSelectedVehicle(nextVehicleID, false);
      } else {
        setVehicleStatus(null);
        setVehicleDevices([]);
        setTelemetryHistory([]);
        setAlerts([]);
        setThresholds([]);
        setSpecialists([]);
        setSelectedDeviceUID(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setIsLoadingDashboard(false);
    }
  }, [loadSelectedVehicle, selectedVehicleID, token]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!selectedVehicleID) {
      return undefined;
    }

    void loadSelectedVehicle(selectedVehicleID);
    const intervalID = window.setInterval(() => {
      void loadSelectedVehicle(selectedVehicleID, false);
    }, 5000);

    return () => window.clearInterval(intervalID);
  }, [loadSelectedVehicle, selectedVehicleID]);

  async function handleCreateVehicle(request: CreateVehicleRequest) {
    setError(null);
    try {
      const createdVehicle = await api.createVehicle(token, request);
      setVehicles((current) => [createdVehicle, ...current]);
      setSelectedVehicleID(createdVehicle.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create vehicle');
    }
  }

  async function handleCreateDevice(request: CreateDeviceRequest) {
    if (!selectedVehicleID) {
      setError('Select a vehicle before creating a device');
      return;
    }

    setError(null);
    try {
      const createdDevice = await api.createDevice(token, selectedVehicleID, request);
      setVehicleDevices((current) => [createdDevice, ...current]);
      setAllDevices((current) => [createdDevice, ...current]);
      setSelectedDeviceUID(createdDevice.device_uid);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create device');
    }
  }

  async function handleTelemetrySubmitted(_: TelemetryIngestionResponse) {
    if (!selectedVehicleID) {
      return;
    }

    await loadSelectedVehicle(selectedVehicleID, false);
    const ownedDevices = await api.listDevices(token);
    setAllDevices(ownedDevices);
  }

  async function handleResolveAlert(alertID: string) {
    setResolvingAlertID(alertID);
    setAlertMessage(null);
    setAlertError(null);

    try {
      const resolved = await api.resolveAlert(token, alertID);
      setAlertMessage(
        `${formatAlertParameter(resolved.type)} incident confirmed resolved.`,
      );
      if (selectedVehicleID) {
        await loadSelectedVehicle(selectedVehicleID, false);
      }
    } catch (err) {
      setAlertError(err instanceof Error ? err.message : 'Failed to resolve alert');
    } finally {
      setResolvingAlertID(null);
    }
  }

  async function handleAssignSpecialist(email: string) {
    if (!selectedVehicleID) {
      setSpecialistError('Select a vehicle before assigning a specialist');
      return;
    }

    setIsAssigningSpecialist(true);
    setSpecialistMessage(null);
    setSpecialistError(null);

    try {
      const assignment = await api.assignVehicleSpecialist(
        token,
        selectedVehicleID,
        email,
      );
      setSpecialistMessage(`Assigned ${assignment.specialist.email}.`);
      const assignments = await api.listVehicleSpecialists(token, selectedVehicleID);
      setSpecialists(assignments);
    } catch (err) {
      setSpecialistError(
        err instanceof Error ? err.message : 'Failed to assign specialist',
      );
    } finally {
      setIsAssigningSpecialist(false);
    }
  }

  async function handleRemoveSpecialist(specialistID: string) {
    if (!selectedVehicleID) {
      return;
    }

    setRemovingSpecialistID(specialistID);
    setSpecialistMessage(null);
    setSpecialistError(null);

    try {
      await api.removeVehicleSpecialist(token, selectedVehicleID, specialistID);
      setSpecialistMessage('Specialist assignment removed.');
      setSpecialists((current) =>
        current.filter((assignment) => assignment.specialist_id !== specialistID),
      );
    } catch (err) {
      setSpecialistError(
        err instanceof Error ? err.message : 'Failed to remove specialist',
      );
    } finally {
      setRemovingSpecialistID(null);
    }
  }

  async function handleRefresh() {
    await loadDashboard();
  }

  function handleSelectVehicle(vehicleID: string) {
    setSelectedVehicleID(vehicleID);
    setVehicleStatus(null);
    setVehicleDevices([]);
    setTelemetryHistory([]);
    setAlerts([]);
    setThresholds([]);
    setSpecialists([]);
    setAlertMessage(null);
    setAlertError(null);
    setSpecialistMessage(null);
    setSpecialistError(null);
    setSelectedDeviceUID(null);
  }

  return (
    <main className="dashboard">
      <header className="topbar">
        <div>
          <p className="eyebrow">Autonexis dashboard</p>
          <h1>Vehicle monitoring overview</h1>
        </div>
        <div className="user-card">
          <span>{user?.email ?? 'Loading user...'}</span>
          <strong>{user?.role ?? '-'}</strong>
          <button className="secondary-button" type="button" onClick={onLogout}>
            Logout
          </button>
        </div>
      </header>

      {error && <div className="error-box">{error}</div>}
      {isLoadingDashboard && <div className="info-box">Loading dashboard...</div>}

      <section className="dashboard-grid">
        <aside className="side-column">
          <VehicleForm onSubmit={handleCreateVehicle} />
          <VehicleList
            vehicles={vehicles}
            selectedVehicleID={selectedVehicleID}
            onSelect={handleSelectVehicle}
          />
          <section className="panel">
            <h2>All my devices</h2>
            <p className="big-number">{allDevices.length}</p>
            <p className="muted">Devices assigned to your vehicles.</p>
          </section>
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
                <p className="muted">No vehicle selected.</p>
              )}
            </div>
            <button className="secondary-button" type="button" onClick={handleRefresh}>
              Manual refresh
            </button>
          </div>

          <section className="info-box">
            Vehicle owners can use this web dashboard for demonstration. In the
            final product direction, the mobile app is planned as the primary
            client for vehicle owners.
          </section>

          <StatusPanel
            status={vehicleStatus}
            isLoading={isRefreshingStatus || isLoadingDashboard}
          />
          {alertMessage && <div className="success-box">{alertMessage}</div>}
          {alertError && <div className="error-box inline">{alertError}</div>}
          <AlertIncidentPanel
            title="Active conditions"
            description="Current warning and critical conditions. These remain open until telemetry stabilizes."
            alerts={activeAlerts}
            isLoading={isLoadingAlerts || isLoadingDashboard}
            emptyMessage="No active incidents for this vehicle."
          />
          <AlertIncidentPanel
            title="Cleared - awaiting inspection"
            description="Telemetry has returned to the recovery zone. Confirm resolution only after the cause has been inspected."
            alerts={clearedAlerts}
            isLoading={isLoadingAlerts || isLoadingDashboard}
            emptyMessage="No cleared incidents are awaiting confirmation."
            actionLabel="Confirm resolved"
            actingAlertID={resolvingAlertID}
            onAction={handleResolveAlert}
          />
          <AlertIncidentPanel
            title="Resolved incidents"
            description="Manually confirmed alert incidents for this vehicle."
            alerts={resolvedAlerts}
            isLoading={isLoadingAlerts || isLoadingDashboard}
            emptyMessage="No resolved incidents are recorded for this vehicle."
          />
          {otherAlerts.length > 0 && (
            <AlertIncidentPanel
              title="Other incidents"
              description="Incidents with a newer lifecycle state that this dashboard does not classify yet."
              alerts={otherAlerts}
              isLoading={isLoadingAlerts || isLoadingDashboard}
              emptyMessage="No other incidents are recorded for this vehicle."
            />
          )}
          <ThresholdsPanel
            thresholds={thresholds}
            isLoading={isLoadingThresholds || isLoadingDashboard}
          />
          {specialistMessage && <div className="success-box">{specialistMessage}</div>}
          {specialistError && <div className="error-box inline">{specialistError}</div>}
          <SpecialistsPanel
            assignments={specialists}
            isLoading={isLoadingSpecialists || isLoadingDashboard}
            isSubmitting={isAssigningSpecialist}
            removingSpecialistID={removingSpecialistID}
            disabled={!selectedVehicleID}
            onAssign={handleAssignSpecialist}
            onRemove={handleRemoveSpecialist}
          />
          <TelemetryHistory
            records={telemetryHistory}
            isLoading={isLoadingTelemetryHistory || isLoadingDashboard}
          />
          <DeviceList devices={vehicleDevices} />
          <DemoTelemetryPanel
            devices={vehicleDevices}
            selectedDeviceUID={selectedDeviceUID}
            onSelectDevice={setSelectedDeviceUID}
            onSubmitted={handleTelemetrySubmitted}
          />
          <DeviceForm
            disabled={!selectedVehicleID}
            onSubmit={handleCreateDevice}
          />
        </section>
      </section>
    </main>
  );
}
