import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { api, errorMessage, isUnauthorizedError } from '../api/client';
import { useMessages } from '../i18n';
import { formatStructuredLabel, formatTimestamp } from '../utils/presentation';
import type {
  Alert,
  MaintenanceRecord,
  ServiceRequest,
  TelemetryRecord,
  ThresholdRule,
  User,
  Vehicle,
  VehicleStatus,
} from '../api/types';
import {
  AlertIncidentPanel,
  formatAlertParameter,
  formatAlertTimestamp,
  splitAlertsByLifecycle,
} from './AlertIncidentPanel';
import { StatusPanel } from './StatusPanel';
import { TelemetryHistory } from './TelemetryHistory';
import { ThresholdsPanel } from './ThresholdsPanel';
import { VehicleList } from './VehicleList';
import { WorkspaceSection, WorkspaceShell } from './WorkspaceShell';

const diagnosticRefreshMs = 5000;

type Props = {
  token: string;
  user: User;
  onLogout: () => void;
  onOpenAccount: () => void;
  onSessionExpired: () => void;
};

const specialistWorkspaceSectionIDs = [
  'overview',
  'assigned-vehicles',
  'diagnostics',
  'service-requests',
  'maintenance',
  'incident-resolution',
] as const;
const requestStatusOrder: Record<string, number> = {
  in_progress: 0,
  assigned: 1,
  completed: 2,
  cancelled: 3,
};

function previewText(value: string, maxLength = 170) {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) {
    return trimmed;
  }

  return `${trimmed.slice(0, maxLength - 1).trimEnd()}...`;
}

function sortServiceRequests(requests: ServiceRequest[]) {
  return [...requests].sort((left, right) => {
    const leftRank = requestStatusOrder[left.status] ?? 9;
    const rightRank = requestStatusOrder[right.status] ?? 9;
    if (leftRank !== rightRank) {
      return leftRank - rightRank;
    }

    return new Date(right.created_at).getTime() - new Date(left.created_at).getTime();
  });
}

export function SpecialistDashboard({
  token,
  user,
  onLogout,
  onOpenAccount,
  onSessionExpired,
}: Props) {
  const localeMessages = useMessages();
  const accountMessages = localeMessages.account;
  const commonMessages = localeMessages.common;
  const workspaceMessages = localeMessages.workspace.specialist;
  const sharedWorkspaceMessages = localeMessages.workspace;
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);
  const [selectedVehicleID, setSelectedVehicleID] = useState<string | null>(null);
  const [status, setStatus] = useState<VehicleStatus | null>(null);
  const [thresholds, setThresholds] = useState<ThresholdRule[]>([]);
  const [telemetryHistory, setTelemetryHistory] = useState<TelemetryRecord[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingVehicle, setIsLoadingVehicle] = useState(false);
  const [isLoadingDiagnostics, setIsLoadingDiagnostics] = useState(false);
  const [isPollingDiagnostics, setIsPollingDiagnostics] = useState(false);
  const [isLoadingServiceRequests, setIsLoadingServiceRequests] = useState(false);
  const [actingServiceRequestID, setActingServiceRequestID] = useState<string | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [serviceRequestMessage, setServiceRequestMessage] = useState<string | null>(
    null,
  );
  const [serviceRequestError, setServiceRequestError] = useState<string | null>(
    null,
  );
  const [resultSummaries, setResultSummaries] = useState<Record<string, string>>({});
  const [maintenanceTitle, setMaintenanceTitle] = useState('');
  const [maintenanceDescription, setMaintenanceDescription] = useState('');
  const [maintenanceServiceDate, setMaintenanceServiceDate] = useState('');
  const [maintenanceMessage, setMaintenanceMessage] = useState<string | null>(null);
  const [maintenanceError, setMaintenanceError] = useState<string | null>(null);
  const [isCreatingMaintenance, setIsCreatingMaintenance] = useState(false);
  const [latestMaintenanceRecord, setLatestMaintenanceRecord] =
    useState<MaintenanceRecord | null>(null);
  const [diagnosticError, setDiagnosticError] = useState<string | null>(null);
  const [resolutionAlertID, setResolutionAlertID] = useState<string | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [resolutionServiceRequestID, setResolutionServiceRequestID] = useState('');
  const [isResolvingAlert, setIsResolvingAlert] = useState(false);
  const [resolutionMessage, setResolutionMessage] = useState<string | null>(null);
  const [resolutionError, setResolutionError] = useState<string | null>(null);
  const [activeWorkspaceSection, setActiveWorkspaceSection] = useState('overview');
  const diagnosticRequestRef = useRef(0);

  const specialistWorkspaceSections = useMemo(
    () =>
      specialistWorkspaceSectionIDs.map((id) => ({
        id,
        label:
          id === 'assigned-vehicles'
            ? workspaceMessages.sections.assignedVehicles
            : id === 'service-requests'
              ? workspaceMessages.sections.serviceRequests
              : id === 'incident-resolution'
                ? workspaceMessages.sections.incidentResolution
                : workspaceMessages.sections[id],
      })),
    [workspaceMessages],
  );
  const selectedVehicle = useMemo(
    () => vehicles.find((vehicle) => vehicle.id === selectedVehicleID) ?? null,
    [vehicles, selectedVehicleID],
  );
  const vehiclesByID = useMemo(
    () => new Map(vehicles.map((vehicle) => [vehicle.id, vehicle])),
    [vehicles],
  );
  const activeAlerts = useMemo(
    () => splitAlertsByLifecycle(alerts).activeAlerts,
    [alerts],
  );
  const { clearedAlerts, resolvedAlerts, otherAlerts } = useMemo(
    () => splitAlertsByLifecycle(alerts),
    [alerts],
  );
  const clearedCriticalAlerts = useMemo(
    () => clearedAlerts.filter((alert) => alert.severity === 'critical'),
    [clearedAlerts],
  );
  const shouldShowInspectionBanner =
    status?.overall_status === 'normal' &&
    activeAlerts.length === 0 &&
    clearedCriticalAlerts.length > 0;
  const latestTelemetryTimestamp = useMemo(
    () => telemetryHistory[0]?.measured_at ?? status?.latest_telemetry?.measured_at ?? null,
    [status?.latest_telemetry?.measured_at, telemetryHistory],
  );
  const serviceRequestQueues = useMemo(() => {
    const sorted = sortServiceRequests(serviceRequests);
    return {
      needsAction: sorted.filter((request) => request.status === 'assigned' || request.status === 'in_progress'),
      completed: sorted.filter((request) => request.status === 'completed'),
      archived: sorted.filter((request) => request.status !== 'assigned' && request.status !== 'in_progress' && request.status !== 'completed'),
    };
  }, [serviceRequests]);

  function handleUnauthorizedError(err: unknown) {
    if (!isUnauthorizedError(err)) {
      return false;
    }

    onSessionExpired();
    return true;
  }

  function handleSpecialistError(
    err: unknown,
    fallback: string,
    setter: (message: string) => void = setError,
  ) {
    if (handleUnauthorizedError(err)) {
      return;
    }

    setter(errorMessage(err, fallback));
  }

  function vehicleLabel(vehicleID: string) {
    const vehicle = vehiclesByID.get(vehicleID);
    if (!vehicle) {
      return vehicleID;
    }

    return `${vehicle.brand} ${vehicle.model} - ${vehicle.license_plate ?? vehicle.vin ?? vehicle.id}`;
  }

  const loadSelectedVehicle = useCallback(
    async (
      vehicleID: string,
      options: { background?: boolean; includeThresholds?: boolean } = {},
    ) => {
      const { background = false, includeThresholds = true } = options;
      const requestID = diagnosticRequestRef.current + 1;
      diagnosticRequestRef.current = requestID;

      if (background) {
        setIsPollingDiagnostics(true);
      } else {
        setIsLoadingVehicle(true);
        setIsLoadingDiagnostics(true);
      }
      setError(null);
      setDiagnosticError(null);

      try {
        const [nextStatus, nextThresholds, nextTelemetry, nextAlerts] =
          await Promise.all([
            api.getSpecialistVehicleStatus(token, vehicleID),
            includeThresholds
              ? api.listSpecialistVehicleThresholds(token, vehicleID)
              : Promise.resolve<ThresholdRule[] | null>(null),
            api.listSpecialistVehicleTelemetry(token, vehicleID, 50),
            api.listSpecialistVehicleAlerts(token, vehicleID, 'all', 50),
          ]);

        if (diagnosticRequestRef.current !== requestID) {
          return;
        }

        setStatus(nextStatus);
        if (nextThresholds) {
          setThresholds(nextThresholds);
        }
        setTelemetryHistory(nextTelemetry);
        setAlerts(nextAlerts);
      } catch (err) {
        if (diagnosticRequestRef.current !== requestID) {
          return;
        }

        if (handleUnauthorizedError(err)) {
          return;
        }

        const message = errorMessage(err, 'Failed to load vehicle diagnostics');
        setDiagnosticError(message);
        if (!background) {
          setError(message);
        }
      } finally {
        if (diagnosticRequestRef.current === requestID) {
          if (background) {
            setIsPollingDiagnostics(false);
          } else {
            setIsLoadingVehicle(false);
            setIsLoadingDiagnostics(false);
          }
        }
      }
    },
    [token],
  );

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setServiceRequestError(null);

    try {
      const [assignedVehicles, assignedRequests] = await Promise.all([
        api.listSpecialistVehicles(token),
        api.listSpecialistServiceRequests(token),
      ]);
      setVehicles(assignedVehicles);
      setServiceRequests(assignedRequests);
      const nextVehicleID = selectedVehicleID ?? assignedVehicles[0]?.id ?? null;
      setSelectedVehicleID(nextVehicleID);
      if (nextVehicleID) {
        await loadSelectedVehicle(nextVehicleID);
      } else {
        setStatus(null);
        setThresholds([]);
        setTelemetryHistory([]);
        setAlerts([]);
        setDiagnosticError(null);
      }
    } catch (err) {
      handleSpecialistError(err, 'Failed to load dashboard');
    } finally {
      setIsLoading(false);
    }
  }, [loadSelectedVehicle, selectedVehicleID, token]);

  useEffect(() => {
    if (!selectedVehicleID) {
      return undefined;
    }

    const intervalID = window.setInterval(() => {
      void loadSelectedVehicle(selectedVehicleID, {
        background: true,
        includeThresholds: false,
      });
    }, diagnosticRefreshMs);

    return () => window.clearInterval(intervalID);
  }, [loadSelectedVehicle, selectedVehicleID]);

  const loadServiceRequests = useCallback(async () => {
    setIsLoadingServiceRequests(true);
    setServiceRequestError(null);

    try {
      const assignedRequests = await api.listSpecialistServiceRequests(token);
      setServiceRequests(assignedRequests);
    } catch (err) {
      handleSpecialistError(err, 'Failed to load service requests', setServiceRequestError);
    } finally {
      setIsLoadingServiceRequests(false);
    }
  }, [token]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  function handleSelectVehicle(vehicleID: string) {
    diagnosticRequestRef.current += 1;
    setSelectedVehicleID(vehicleID);
    setStatus(null);
    setThresholds([]);
    setTelemetryHistory([]);
    setAlerts([]);
    setDiagnosticError(null);
    setMaintenanceMessage(null);
    setMaintenanceError(null);
    setServiceRequestMessage(null);
    setServiceRequestError(null);
    resetResolutionForm();
    setLatestMaintenanceRecord(null);
    void loadSelectedVehicle(vehicleID);
  }

  function resetResolutionForm() {
    setResolutionAlertID(null);
    setResolutionNote('');
    setResolutionServiceRequestID('');
    setResolutionError(null);
  }

  async function handleStartServiceRequest(requestID: string) {
    setActingServiceRequestID(requestID);
    setServiceRequestMessage(null);
    setServiceRequestError(null);

    try {
      await api.startSpecialistServiceRequest(token, requestID);
      await loadServiceRequests();
      setServiceRequestMessage('Service request moved to in progress.');
    } catch (err) {
      handleSpecialistError(err, 'Failed to start service request', setServiceRequestError);
    } finally {
      setActingServiceRequestID(null);
    }
  }

  async function handleCompleteServiceRequest(requestID: string) {
    const resultSummary = (resultSummaries[requestID] ?? '').trim();
    if (!resultSummary) {
      setServiceRequestError('Result summary is required to complete a request.');
      return;
    }

    setActingServiceRequestID(requestID);
    setServiceRequestMessage(null);
    setServiceRequestError(null);

    try {
      await api.completeSpecialistServiceRequest(token, requestID, {
        result_summary: resultSummary,
      });
      await loadServiceRequests();
      setResultSummaries((current) => ({ ...current, [requestID]: '' }));
      setServiceRequestMessage('Service request completed.');
    } catch (err) {
      handleSpecialistError(err, 'Failed to complete service request', setServiceRequestError);
    } finally {
      setActingServiceRequestID(null);
    }
  }

  async function handleCreateMaintenanceRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMaintenanceMessage(null);
    setMaintenanceError(null);

    if (!selectedVehicleID) {
      setMaintenanceError('Select an assigned vehicle before creating a record.');
      return;
    }

    const title = maintenanceTitle.trim();
    const description = maintenanceDescription.trim();
    if (!title || !description || !maintenanceServiceDate) {
      setMaintenanceError('Title, description, and service date are required.');
      return;
    }

    setIsCreatingMaintenance(true);
    try {
      const record = await api.createSpecialistMaintenanceRecord(
        token,
        selectedVehicleID,
        {
          title,
          description,
          service_date: maintenanceServiceDate,
        },
      );
      setLatestMaintenanceRecord(record);
      setMaintenanceTitle('');
      setMaintenanceDescription('');
      setMaintenanceServiceDate('');
      setMaintenanceMessage('Maintenance record created. The owner can now view it in Android maintenance history.');
    } catch (err) {
      handleSpecialistError(err, 'Failed to create maintenance record', setMaintenanceError);
    } finally {
      setIsCreatingMaintenance(false);
    }
  }

  function linkedCompletedRequestsForAlert(alert: Alert) {
    return serviceRequests.filter(
      (request) =>
        request.vehicle_id === alert.vehicle_id &&
        request.source_alert_id === alert.id &&
        request.assigned_specialist_id === user.id &&
        request.status === 'completed',
    );
  }

  function linkedServiceRequestForAlert(alert: Alert) {
    if (!alert.resolution_service_request_id) {
      return null;
    }

    return (
      serviceRequests.find(
        (request) => request.id === alert.resolution_service_request_id,
      ) ?? null
    );
  }

  async function handleResolveIncident(
    event: FormEvent<HTMLFormElement>,
    alert: Alert,
  ) {
    event.preventDefault();
    const trimmedNote = resolutionNote.trim();
    setResolutionMessage(null);
    setResolutionError(null);

    if (trimmedNote.length < 10 || trimmedNote.length > 2000) {
      setResolutionError('Resolution note must be 10-2000 characters.');
      return;
    }

    setIsResolvingAlert(true);
    try {
      await api.resolveSpecialistAlert(token, alert.id, {
        resolution_note: trimmedNote,
        service_request_id: resolutionServiceRequestID || undefined,
      });

      if (selectedVehicleID) {
        await Promise.all([
          loadSelectedVehicle(selectedVehicleID),
          loadServiceRequests(),
        ]);
      } else {
        await loadServiceRequests();
      }

      resetResolutionForm();
      setResolutionMessage('Incident resolution confirmed.');
    } catch (err) {
      handleSpecialistError(err, 'Failed to resolve incident', setResolutionError);
    } finally {
      setIsResolvingAlert(false);
    }
  }


  function renderServiceRequestCard(request: ServiceRequest) {
    const isActing = actingServiceRequestID === request.id;
    const canStart = request.status === 'assigned';
    const canComplete = request.status === 'in_progress';
    const hasAction = canStart || canComplete;

    return (
      <article className={`service-request-card specialist-request-card ${hasAction ? 'actionable' : 'readonly'}`} key={request.id}>
        <div className="service-request-main">
          <div className="specialist-request-heading">
            <div>
              <h3>{request.title}</h3>
              <p className="muted">{vehicleLabel(request.vehicle_id)}</p>
            </div>
            <div className="specialist-request-badges">
              <span className={`priority-pill ${request.priority}`}>{formatStructuredLabel(request.priority)}</span>
              <span className={`status-pill ${request.status}`}>{formatStructuredLabel(request.status)}</span>
            </div>
          </div>

          <div className="specialist-request-time-row">
            <span>Created {formatTimestamp(request.created_at)}</span>
            {request.assigned_at && <span>Assigned {formatTimestamp(request.assigned_at)}</span>}
          </div>

          <p className="specialist-request-description">{previewText(request.description)}</p>

          {request.result_summary && (
            <div className="specialist-result-summary">
              <strong>Result</strong>
              <span>{request.result_summary}</span>
            </div>
          )}
        </div>

        {hasAction && (
          <div className="service-request-actions specialist-request-actions">
            {canStart && (
              <button
                className="primary-button"
                disabled={isActing}
                type="button"
                onClick={() => void handleStartServiceRequest(request.id)}
              >
                {isActing ? 'Starting...' : 'Start work'}
              </button>
            )}

            {canComplete && (
              <>
                <label>
                  Result summary
                  <textarea
                    disabled={isActing}
                    onChange={(event) =>
                      setResultSummaries((current) => ({
                        ...current,
                        [request.id]: event.target.value,
                      }))
                    }
                    placeholder="Describe the diagnostic result."
                    rows={3}
                    value={resultSummaries[request.id] ?? ''}
                  />
                </label>
                <button
                  className="primary-button"
                  disabled={isActing}
                  type="button"
                  onClick={() => void handleCompleteServiceRequest(request.id)}
                >
                  {isActing ? 'Completing...' : 'Complete'}
                </button>
              </>
            )}
          </div>
        )}
      </article>
    );
  }
  function renderResolutionForm(alert: Alert) {
    if (resolutionAlertID !== alert.id) {
      return (
        <button
          className="secondary-button"
          type="button"
          onClick={() => {
            setResolutionAlertID(alert.id);
            setResolutionNote('');
            setResolutionServiceRequestID('');
            setResolutionError(null);
            setResolutionMessage(null);
          }}
        >
          Resolve incident
        </button>
      );
    }

    const linkedRequests = linkedCompletedRequestsForAlert(alert);

    return (
      <form
        className="alert-resolution-form"
        onSubmit={(event) => void handleResolveIncident(event, alert)}
      >
        <label>
          Diagnostic resolution note
          <textarea
            disabled={isResolvingAlert}
            maxLength={2000}
            onChange={(event) => setResolutionNote(event.target.value)}
            placeholder="Describe the confirmed repair or diagnostic conclusion."
            rows={4}
            value={resolutionNote}
          />
        </label>
        <small>{resolutionNote.trim().length}/2000 characters</small>

        <label>
          Linked completed service request
          <select
            disabled={isResolvingAlert}
            onChange={(event) => setResolutionServiceRequestID(event.target.value)}
            value={resolutionServiceRequestID}
          >
            <option value="">No linked service request</option>
            {linkedRequests.map((request) => (
              <option key={request.id} value={request.id}>
                {request.title}
              </option>
            ))}
          </select>
        </label>
        {linkedRequests.length === 0 && (
          <small>
            No completed service request is linked to this incident yet.
          </small>
        )}

        <div className="alert-resolution-actions">
          <button
            className="secondary-button"
            disabled={isResolvingAlert}
            type="button"
            onClick={resetResolutionForm}
          >
            Cancel
          </button>
          <button
            className="primary-button"
            disabled={isResolvingAlert}
            type="submit"
          >
            {isResolvingAlert ? 'Confirming...' : 'Confirm resolution'}
          </button>
        </div>
      </form>
    );
  }

  function renderResolvedIncidentDetails(alert: Alert) {
    const request = linkedServiceRequestForAlert(alert);

    if (!alert.resolution_service_request_id) {
      return null;
    }

    return (
      <div className="alert-linked-service-request">
        {request ? (
          <>
            <strong>Linked service request:</strong> {request.title}
            {request.result_summary && (
              <span>
                <strong>Result:</strong> {request.result_summary}
              </span>
            )}
          </>
        ) : (
          <span>Linked service request is not available in this workspace.</span>
        )}
      </div>
    );
  }

  return (
    <WorkspaceShell
      eyebrow={workspaceMessages.kicker}
      title={workspaceMessages.title}
      description={workspaceMessages.description}
      userEmail={user.email}
      userRole={formatStructuredLabel(user.role, commonMessages.notAvailable, localeMessages.structuredLabels)}
      sections={specialistWorkspaceSections}
      activeSection={activeWorkspaceSection}
      onSectionChange={setActiveWorkspaceSection}
      onOpenAccount={onOpenAccount}
      onLogout={onLogout}
      accountLabel={accountMessages.button}
      logoutLabel={commonMessages.logout}
      navigationLabel={sharedWorkspaceMessages.navigationLabel}
      sectionsLabel={sharedWorkspaceMessages.sectionsLabel}
      metricsLabel={sharedWorkspaceMessages.metricsLabel}
      metrics={[
        { label: workspaceMessages.metrics.assignedVehicles, value: vehicles.length },
        { label: workspaceMessages.metrics.assignedRequests, value: serviceRequests.length },
        { label: workspaceMessages.metrics.activeConditions, value: activeAlerts.length },
        { label: workspaceMessages.metrics.clearedIncidents, value: clearedAlerts.length },
      ]}
    >
      {error && <div className="error-box">{error}</div>}
      {isLoading && <div className="info-box">{commonMessages.loadingAssignedVehicles}</div>}

      <div className="panel selected-vehicle workspace-context-panel">
        <div>
          <h2>Selected vehicle</h2>
          {selectedVehicle ? (
            <p>
              {selectedVehicle.brand} {selectedVehicle.model} -{' '}
              {selectedVehicle.vin ?? 'VIN not set'}
            </p>
          ) : (
            <p className="muted">
              No assigned vehicle selected. Ask an administrator to assign you to a vehicle for diagnostics.
            </p>
          )}
        </div>
        <button
          className="secondary-button"
          type="button"
          onClick={() => void loadDashboard()}
        >
          {commonMessages.manualRefresh}
        </button>
      </div>

      <WorkspaceSection active={activeWorkspaceSection === 'overview'}>
        <section className="panel">
          <h2>Workspace overview</h2>
          <p className="muted">
            Use the navigation to move between assigned vehicles, diagnostic telemetry,
            service-request work, maintenance notes, and specialist-confirmed incident resolution.
          </p>
          <div className="metric-grid">
            <div className="metric-card">
              <span>Selected vehicle</span>
              <strong>{selectedVehicle ? `${selectedVehicle.brand} ${selectedVehicle.model}` : 'None'}</strong>
            </div>
            <div className="metric-card">
              <span>Telemetry records loaded</span>
              <strong>{telemetryHistory.length}</strong>
            </div>
            <div className="metric-card">
              <span>Thresholds</span>
              <strong>{thresholds.length}</strong>
            </div>
            <div className="metric-card">
              <span>Open requests</span>
              <strong>{serviceRequests.filter((request) => ['assigned', 'in_progress'].includes(request.status)).length}</strong>
            </div>
          </div>
        </section>
      </WorkspaceSection>

      <WorkspaceSection active={activeWorkspaceSection === 'assigned-vehicles'}>
        <section className="dashboard-grid workspace-dashboard-grid">
          <aside className="side-column">
            <section className="panel">
              <h2>Specialist access</h2>
              <p className="muted">
                You can view only vehicles assigned by an administrator. Thresholds are read-only in this step.
              </p>
            </section>
            <VehicleList
              vehicles={vehicles}
              selectedVehicleID={selectedVehicleID}
              onSelect={handleSelectVehicle}
            />
          </aside>
        </section>
      </WorkspaceSection>

      <WorkspaceSection active={activeWorkspaceSection === 'service-requests'}>
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Assigned service requests</h2>
              <p className="muted">
                Work through administrator-assigned owner requests and record the final diagnostic result.
              </p>
            </div>
            <button
              className="secondary-button"
              disabled={isLoadingServiceRequests}
              type="button"
              onClick={() => void loadServiceRequests()}
            >
              {isLoadingServiceRequests ? commonMessages.refreshing : commonMessages.refreshRequests}
            </button>
          </div>

          {serviceRequestMessage && <div className="success-box">{serviceRequestMessage}</div>}
          {serviceRequestError && <div className="error-box inline">{serviceRequestError}</div>}

          {isLoadingServiceRequests ? (
            <p className="info-box">{commonMessages.loadingServiceRequests}</p>
          ) : serviceRequests.length === 0 ? (
            <p className="empty-state">No service requests are assigned to you yet.</p>
          ) : (
            <div className="specialist-request-queues">
              <RequestQueue
                title="Needs action"
                description="Assigned and in-progress requests that are waiting for your next step."
                emptyMessage="No requests currently need action."
                requests={serviceRequestQueues.needsAction}
                renderRequest={renderServiceRequestCard}
              />
              <RequestQueue
                title="Completed"
                description="Finished requests with recorded diagnostic results."
                emptyMessage="No completed requests yet."
                requests={serviceRequestQueues.completed}
                renderRequest={renderServiceRequestCard}
              />
              <RequestQueue
                title="Cancelled / archived"
                description="Requests that no longer require specialist action."
                emptyMessage="No cancelled or archived requests."
                requests={serviceRequestQueues.archived}
                renderRequest={renderServiceRequestCard}
              />
            </div>
          )}
        </section>
      </WorkspaceSection>

      <WorkspaceSection active={activeWorkspaceSection === 'diagnostics'}>
        <section className="panel specialist-diagnostic-summary">
          <div className="panel-header">
            <div>
              <h2>Diagnostic summary</h2>
              <p className="muted">Current working context for the selected assigned vehicle.</p>
            </div>
            {(isPollingDiagnostics || isLoadingDiagnostics) && (
              <span className="badge">{isPollingDiagnostics ? commonMessages.polling : commonMessages.loading}</span>
            )}
          </div>
          <div className="metric-grid compact diagnostic-summary-grid">
            <div className="metric-card">
              <span>Vehicle</span>
              <strong>{selectedVehicle ? `${selectedVehicle.brand} ${selectedVehicle.model}` : 'None selected'}</strong>
            </div>
            <div className="metric-card">
              <span>Overall status</span>
              <strong>{formatStructuredLabel(status?.overall_status)}</strong>
            </div>
            <div className="metric-card">
              <span>Active conditions</span>
              <strong>{activeAlerts.length}</strong>
            </div>
            <div className="metric-card">
              <span>Latest telemetry</span>
              <strong>{formatTimestamp(latestTelemetryTimestamp)}</strong>
            </div>
          </div>
        </section>
        <StatusPanel status={status} isLoading={isLoadingVehicle} />
        {shouldShowInspectionBanner && <ClearedCriticalAttentionBanner alerts={clearedCriticalAlerts} />}
        <ThresholdsPanel thresholds={thresholds} isLoading={isLoadingVehicle} audience="specialist" />
        {diagnosticError && <div className="error-box inline">{diagnosticError}</div>}
        <TelemetryHistory
          records={telemetryHistory}
          isLoading={isLoadingDiagnostics}
          title="Diagnostic telemetry history"
          description="Newest 50 telemetry records for the selected assigned vehicle."
          emptyMessage="No telemetry records are available for this assigned vehicle yet."
          loadingMessage={commonMessages.loadingDiagnosticTelemetry}
        />
        <AlertIncidentPanel
          title="Active conditions"
          description="Current warning and critical conditions for this assigned vehicle. Specialist access is read-only."
          alerts={activeAlerts}
          emptyMessage="No active conditions for this assigned vehicle."
          isLoading={isLoadingDiagnostics}
          isRefreshing={isPollingDiagnostics}
        />
      </WorkspaceSection>

      <WorkspaceSection active={activeWorkspaceSection === 'maintenance'}>
        <section className="panel">
          <h2>Create maintenance record</h2>
          <p className="muted">Record the completed service work for the selected vehicle. The owner will see this note in Android maintenance history.</p>

          {maintenanceMessage && <div className="success-box">{maintenanceMessage}</div>}
          {maintenanceError && <div className="error-box inline">{maintenanceError}</div>}

          <form className="form-grid specialist-maintenance-form" onSubmit={handleCreateMaintenanceRecord}>
            <label>
              Title
              <input
                disabled={!selectedVehicleID || isCreatingMaintenance}
                maxLength={255}
                onChange={(event) => setMaintenanceTitle(event.target.value)}
                placeholder="Oil and filter replacement"
                value={maintenanceTitle}
              />
            </label>

            <label>
              Service date
              <input
                disabled={!selectedVehicleID || isCreatingMaintenance}
                onChange={(event) => setMaintenanceServiceDate(event.target.value)}
                type="date"
                value={maintenanceServiceDate}
              />
            </label>

            <label>
              Description
              <textarea
                disabled={!selectedVehicleID || isCreatingMaintenance}
                onChange={(event) => setMaintenanceDescription(event.target.value)}
                placeholder="Describe what was inspected or repaired."
                rows={4}
                value={maintenanceDescription}
              />
            </label>

            <button className="primary-button full-width-action" disabled={!selectedVehicleID || isCreatingMaintenance} type="submit">
              {isCreatingMaintenance ? 'Creating...' : 'Create maintenance record'}
            </button>
          </form>

          {latestMaintenanceRecord && (
            <div className="info-box">
              Created record visible to owner: {latestMaintenanceRecord.title} on {formatTimestamp(latestMaintenanceRecord.service_date)}
            </div>
          )}
        </section>
      </WorkspaceSection>

      <WorkspaceSection active={activeWorkspaceSection === 'incident-resolution'}>
        {resolutionMessage && <div className="success-box">{resolutionMessage}</div>}
        {resolutionError && <div className="error-box inline">{resolutionError}</div>}
        <AlertIncidentPanel
          title="Cleared - awaiting inspection"
          description="Telemetry has stabilized, but specialist confirmation is required before the incident is resolved."
          alerts={clearedAlerts}
          emptyMessage="No cleared incidents are awaiting inspection."
          isLoading={isLoadingDiagnostics}
          isRefreshing={isPollingDiagnostics}
          clearedNote="Telemetry has stabilized, but the underlying cause has not been confirmed as repaired. Specialist confirmation is required."
          renderAction={renderResolutionForm}
        />
        <AlertIncidentPanel
          title="Resolved incidents"
          description="Previously confirmed alert incidents for this assigned vehicle."
          alerts={resolvedAlerts}
          emptyMessage="No resolved incidents are recorded for this assigned vehicle."
          isLoading={isLoadingDiagnostics}
          isRefreshing={isPollingDiagnostics}
          renderExtra={renderResolvedIncidentDetails}
        />
        {otherAlerts.length > 0 && (
          <AlertIncidentPanel
            title="Other incidents"
            description="Incidents with a newer lifecycle state that this dashboard does not classify yet."
            alerts={otherAlerts}
            emptyMessage="No other incidents are recorded for this assigned vehicle."
            isLoading={isLoadingDiagnostics}
            isRefreshing={isPollingDiagnostics}
          />
        )}
      </WorkspaceSection>
    </WorkspaceShell>
  );
}

function RequestQueue({
  title,
  description,
  emptyMessage,
  requests,
  renderRequest,
}: {
  title: string;
  description: string;
  emptyMessage: string;
  requests: ServiceRequest[];
  renderRequest: (request: ServiceRequest) => JSX.Element;
}) {
  return (
    <section className="specialist-request-queue">
      <div className="specialist-request-queue-header">
        <div>
          <h3>{title}</h3>
          <p className="muted">{description}</p>
        </div>
        <span className="badge">{requests.length}</span>
      </div>
      {requests.length === 0 ? (
        <p className="empty-state compact-empty">{emptyMessage}</p>
      ) : (
        <div className="list-stack">{requests.map(renderRequest)}</div>
      )}
    </section>
  );
}
function ClearedCriticalAttentionBanner({ alerts }: { alerts: Alert[] }) {
  return (
    <section className="attention-banner">
      <div>
        <h2>Current telemetry is normal, but inspection is still recommended.</h2>
        <p className="muted">
          A critical incident has cleared after telemetry stabilization, but the
          underlying cause still needs confirmation.
        </p>
      </div>
      <div className="attention-list">
        {alerts.map((alert) => (
          <article key={alert.id}>
            <strong>{formatAlertParameter(alert.type)}</strong>
            <span>Occurrences: {alert.occurrence_count}</span>
            <span>
              Last triggered: {formatAlertTimestamp(alert.last_triggered_at)}
            </span>
            <span>Cleared: {formatAlertTimestamp(alert.cleared_at)}</span>
          </article>
        ))}
      </div>
    </section>
  );
}
