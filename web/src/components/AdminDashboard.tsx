import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import type { SpecialistAssignment, User, Vehicle } from '../api/types';

type Props = {
  token: string;
  user: User;
  onLogout: () => void;
};

export function AdminDashboard({ token, user, onLogout }: Props) {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [specialists, setSpecialists] = useState<User[]>([]);
  const [assignments, setAssignments] = useState<SpecialistAssignment[]>([]);
  const [selectedVehicleID, setSelectedVehicleID] = useState<string | null>(null);
  const [selectedSpecialistID, setSelectedSpecialistID] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingAssignments, setIsLoadingAssignments] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);
  const [removingSpecialistID, setRemovingSpecialistID] = useState<string | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const selectedVehicle = useMemo(
    () => vehicles.find((vehicle) => vehicle.id === selectedVehicleID) ?? null,
    [selectedVehicleID, vehicles],
  );
  const assignedSpecialistIDs = useMemo(
    () => new Set(assignments.map((assignment) => assignment.specialist_id)),
    [assignments],
  );
  const availableSpecialists = useMemo(
    () =>
      specialists.filter(
        (specialist) => !assignedSpecialistIDs.has(specialist.id),
      ),
    [assignedSpecialistIDs, specialists],
  );

  useEffect(() => {
    let isCurrent = true;

    async function loadDashboard() {
      setIsLoading(true);
      setError(null);
      try {
        const [loadedVehicles, loadedSpecialists] = await Promise.all([
          api.listAdminVehicles(token),
          api.listAdminSpecialists(token),
        ]);

        if (!isCurrent) {
          return;
        }

        setVehicles(loadedVehicles);
        setSpecialists(loadedSpecialists);
        setSelectedVehicleID((current) => {
          if (current && loadedVehicles.some((vehicle) => vehicle.id === current)) {
            return current;
          }

          return loadedVehicles[0]?.id ?? null;
        });
      } catch (err) {
        if (isCurrent) {
          setError(err instanceof Error ? err.message : 'Failed to load admin data');
        }
      } finally {
        if (isCurrent) {
          setIsLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      isCurrent = false;
    };
  }, [token]);

  useEffect(() => {
    if (!selectedVehicleID) {
      setAssignments([]);
      return;
    }

    let isCurrent = true;
    setIsLoadingAssignments(true);
    setError(null);

    api
      .listAdminVehicleSpecialists(token, selectedVehicleID)
      .then((loadedAssignments) => {
        if (isCurrent) {
          setAssignments(loadedAssignments);
        }
      })
      .catch((err) => {
        if (isCurrent) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load specialist assignments',
          );
        }
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoadingAssignments(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [selectedVehicleID, token]);

  useEffect(() => {
    if (
      selectedSpecialistID &&
      !availableSpecialists.some((specialist) => specialist.id === selectedSpecialistID)
    ) {
      setSelectedSpecialistID('');
    }
  }, [availableSpecialists, selectedSpecialistID]);

  async function handleRefresh() {
    setIsLoading(true);
    setError(null);
    setMessage(null);
    try {
      const [loadedVehicles, loadedSpecialists] = await Promise.all([
        api.listAdminVehicles(token),
        api.listAdminSpecialists(token),
      ]);
      setVehicles(loadedVehicles);
      setSpecialists(loadedSpecialists);
      if (selectedVehicleID) {
        const loadedAssignments = await api.listAdminVehicleSpecialists(
          token,
          selectedVehicleID,
        );
        setAssignments(loadedAssignments);
      }
      setMessage('Admin data refreshed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh admin data');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleAssign() {
    if (!selectedVehicleID || !selectedSpecialistID) {
      return;
    }

    setIsAssigning(true);
    setError(null);
    setMessage(null);
    try {
      await api.assignAdminVehicleSpecialist(
        token,
        selectedVehicleID,
        selectedSpecialistID,
      );
      const loadedAssignments = await api.listAdminVehicleSpecialists(
        token,
        selectedVehicleID,
      );
      setAssignments(loadedAssignments);
      setSelectedSpecialistID('');
      setMessage('Technical specialist assigned to vehicle.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to assign technical specialist',
      );
    } finally {
      setIsAssigning(false);
    }
  }

  async function handleRemove(specialistID: string) {
    if (!selectedVehicleID) {
      return;
    }

    setRemovingSpecialistID(specialistID);
    setError(null);
    setMessage(null);
    try {
      await api.removeAdminVehicleSpecialist(token, selectedVehicleID, specialistID);
      setAssignments((current) =>
        current.filter((assignment) => assignment.specialist_id !== specialistID),
      );
      setMessage('Specialist assignment removed.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to remove specialist assignment',
      );
    } finally {
      setRemovingSpecialistID(null);
    }
  }

  return (
    <main className="dashboard">
      <header className="topbar">
        <div>
          <p className="eyebrow">Autonexis administration</p>
          <h1>Administrator workspace</h1>
        </div>
        <div className="user-card">
          <span>{user.email}</span>
          <strong>{user.role}</strong>
          <button className="secondary-button" type="button" onClick={onLogout}>
            Logout
          </button>
        </div>
      </header>

      {error && <p className="error-box">{error}</p>}
      {message && <p className="success-box">{message}</p>}

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Specialist assignment management</h2>
            <p className="muted">
              Administrators manage organizational access to vehicles. Technical
              specialists can then use their read-only diagnostic workspace for
              assigned vehicles.
            </p>
          </div>
          <button
            className="secondary-button"
            disabled={isLoading}
            type="button"
            onClick={() => void handleRefresh()}
          >
            {isLoading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
        <div className="metric-grid">
          <div className="metric-card">
            <span>Vehicles</span>
            <strong>{vehicles.length}</strong>
          </div>
          <div className="metric-card">
            <span>Technical specialists</span>
            <strong>{specialists.length}</strong>
          </div>
          <div className="metric-card">
            <span>Assigned to selected vehicle</span>
            <strong>{assignments.length}</strong>
          </div>
        </div>
      </section>

      <div className="dashboard-grid">
        <div className="side-column">
          <section className="panel">
            <h2>Vehicles</h2>
            {vehicles.length === 0 ? (
              <p className="empty-state">No vehicles are registered yet.</p>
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
                    onClick={() => {
                      setSelectedVehicleID(vehicle.id);
                      setMessage(null);
                    }}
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

          <section className="panel">
            <h2>Technical specialists</h2>
            {specialists.length === 0 ? (
              <p className="empty-state">
                No users with the technical_specialist role exist yet.
              </p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Email</th>
                      <th>Name</th>
                    </tr>
                  </thead>
                  <tbody>
                    {specialists.map((specialist) => (
                      <tr key={specialist.id}>
                        <td>{specialist.email}</td>
                        <td>{specialist.full_name}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <div className="main-column">
          <section className="panel">
            <div className="panel-header">
              <div>
                <h2>Selected vehicle</h2>
                {selectedVehicle ? (
                  <p className="muted">
                    {selectedVehicle.brand} {selectedVehicle.model} -{' '}
                    {selectedVehicle.license_plate ?? 'No plate'}
                  </p>
                ) : (
                  <p className="muted">Select a vehicle to manage access.</p>
                )}
              </div>
              {isLoadingAssignments && <span className="badge">Refreshing</span>}
            </div>

            <div className="form-grid">
              <label className="select-label">
                Assign technical specialist
                <select
                  disabled={
                    !selectedVehicleID ||
                    availableSpecialists.length === 0 ||
                    isAssigning
                  }
                  value={selectedSpecialistID}
                  onChange={(event) => setSelectedSpecialistID(event.target.value)}
                >
                  <option value="">Select specialist</option>
                  {availableSpecialists.map((specialist) => (
                    <option key={specialist.id} value={specialist.id}>
                      {specialist.email}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="primary-button"
                disabled={!selectedSpecialistID || isAssigning}
                type="button"
                onClick={() => void handleAssign()}
              >
                {isAssigning ? 'Assigning...' : 'Assign specialist'}
              </button>
            </div>

            {availableSpecialists.length === 0 && specialists.length > 0 && (
              <p className="muted">
                All available technical specialists are already assigned to this
                vehicle.
              </p>
            )}
          </section>

          <section className="panel">
            <h2>Assigned specialists</h2>
            {assignments.length === 0 ? (
              <p className="empty-state">
                No technical specialists are assigned to this vehicle yet.
              </p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Email</th>
                      <th>Name</th>
                      <th>Assigned at</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assignments.map((assignment) => (
                      <tr key={assignment.id}>
                        <td>{assignment.specialist.email}</td>
                        <td>{assignment.specialist.full_name}</td>
                        <td>
                          {new Date(assignment.created_at).toLocaleString()}
                        </td>
                        <td>
                          <button
                            className="secondary-button"
                            disabled={
                              removingSpecialistID === assignment.specialist_id
                            }
                            type="button"
                            onClick={() =>
                              void handleRemove(assignment.specialist_id)
                            }
                          >
                            {removingSpecialistID === assignment.specialist_id
                              ? 'Removing...'
                              : 'Remove'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="panel">
            <h2>Planned admin functions</h2>
            <p className="muted">
              User and role management, recommendation workflows, and specialist
              threshold editing are intentionally left for later steps. No threshold
              editing is available in this dashboard foundation.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
