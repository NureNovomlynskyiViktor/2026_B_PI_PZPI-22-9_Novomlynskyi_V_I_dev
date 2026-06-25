import { useEffect, useMemo, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import { api } from '../api/client';
import { messages, defaultLocale } from '../i18n';
import { AdminAuditLogPanel } from './AdminAuditLogPanel';
import { WorkspaceSection, WorkspaceShell } from './WorkspaceShell';
import type {
  SpecialistAssignment,
  SpecialistCompetency,
  SpecialistRecommendation,
  ServiceRequest,
  User,
  Vehicle,
  VehicleActivationResponse,
} from '../api/types';

type Props = {
  token: string;
  user: User;
  onLogout: () => void;
  onOpenAccount: () => void;
};

const accountMessages = messages[defaultLocale].account;

const adminWorkspaceSections = [
  { id: 'overview', label: 'Overview' },
  { id: 'vehicle-onboarding', label: 'Vehicle onboarding' },
  { id: 'service-requests', label: 'Service requests' },
  { id: 'specialist-assignments', label: 'Specialist assignments' },
  { id: 'users', label: 'Users' },
  { id: 'audit-log', label: 'Audit log' },
] as const;

const supportedCompetencies = [
  { code: 'engine_diagnostics', name: 'Engine diagnostics' },
  { code: 'battery_and_electrical', name: 'Battery and electrical systems' },
  { code: 'vibration_analysis', name: 'Vibration analysis' },
  { code: 'fuel_system', name: 'Fuel system' },
  { code: 'general_maintenance', name: 'General maintenance' },
  { code: 'iot_device_setup', name: 'IoT device setup' },
];

const serviceRequestStatuses = [
  { value: '', label: 'All statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

const adminUserRoleFilters = [
  { value: '', label: 'All roles' },
  { value: 'vehicle_owner', label: 'Vehicle owner' },
  { value: 'technical_specialist', label: 'Technical specialist' },
  { value: 'administrator', label: 'Administrator' },
];

const adminUserStatusFilters = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

const openServiceRequestStatuses = new Set([
  'pending',
  'assigned',
  'in_progress',
]);

const requestQueueDefinitions = [
  {
    id: 'needs-assignment',
    title: 'Needs assignment',
    description: 'Owner requests waiting for administrator triage.',
    statuses: ['pending'],
  },
  {
    id: 'active-work',
    title: 'Assigned / in progress',
    description: 'Requests already routed to a technical specialist.',
    statuses: ['assigned', 'in_progress'],
  },
  {
    id: 'completed-work',
    title: 'Completed',
    description: 'Finished requests kept for operational history.',
    statuses: ['completed'],
  },
  {
    id: 'archived-work',
    title: 'Cancelled / archived',
    description: 'Requests that no longer need action.',
    statuses: ['cancelled'],
  },
] as const;

const serviceRequestStatusRank: Record<string, number> = {
  pending: 0,
  assigned: 1,
  in_progress: 2,
  completed: 3,
  cancelled: 4,
};

function compareServiceRequests(a: ServiceRequest, b: ServiceRequest) {
  const statusDelta =
    (serviceRequestStatusRank[a.status] ?? 99) -
    (serviceRequestStatusRank[b.status] ?? 99);

  if (statusDelta !== 0) {
    return statusDelta;
  }

  return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
}

type ActivationFormState = {
  vin: string;
  brand: string;
  model: string;
  year: string;
  license_plate: string;
  device_uid: string;
  device_name: string;
};

const emptyActivationForm: ActivationFormState = {
  vin: '',
  brand: '',
  model: '',
  year: '',
  license_plate: '',
  device_uid: '',
  device_name: '',
};

type AdminUserFilterState = {
  search: string;
  role: string;
  status: string;
};

type PendingUserAction = {
  user: User;
  action: 'deactivate' | 'reactivate';
};

const emptyAdminUserFilters: AdminUserFilterState = {
  search: '',
  role: '',
  status: '',
};

export function AdminDashboard({ token, user, onLogout, onOpenAccount }: Props) {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [specialists, setSpecialists] = useState<User[]>([]);
  const [assignments, setAssignments] = useState<SpecialistAssignment[]>([]);
  const [recommendations, setRecommendations] = useState<SpecialistRecommendation[]>(
    [],
  );
  const [competencies, setCompetencies] = useState<SpecialistCompetency[]>([]);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);
  const [adminUsers, setAdminUsers] = useState<User[]>([]);
  const [selectedVehicleID, setSelectedVehicleID] = useState<string | null>(null);
  const [selectedSpecialistID, setSelectedSpecialistID] = useState('');
  const [serviceRequestStatusFilter, setServiceRequestStatusFilter] = useState('');
  const [adminUserFilters, setAdminUserFilters] = useState<AdminUserFilterState>(
    emptyAdminUserFilters,
  );
  const [auditLogRefreshKey, setAuditLogRefreshKey] = useState(0);
  const [serviceRequestSpecialistSelections, setServiceRequestSpecialistSelections] =
    useState<Record<string, string>>({});
  const [selectedCompetencySpecialistID, setSelectedCompetencySpecialistID] =
    useState<string | null>(null);
  const [selectedCompetencyCodes, setSelectedCompetencyCodes] = useState<string[]>(
    [],
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingAssignments, setIsLoadingAssignments] = useState(false);
  const [isLoadingRecommendations, setIsLoadingRecommendations] = useState(false);
  const [isLoadingCompetencies, setIsLoadingCompetencies] = useState(false);
  const [isLoadingServiceRequests, setIsLoadingServiceRequests] = useState(false);
  const [isLoadingAdminUsers, setIsLoadingAdminUsers] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);
  const [actingServiceRequestID, setActingServiceRequestID] = useState<string | null>(
    null,
  );
  const [actingUserID, setActingUserID] = useState<string | null>(null);
  const [pendingUserAction, setPendingUserAction] =
    useState<PendingUserAction | null>(null);
  const [deactivationReason, setDeactivationReason] = useState('');
  const [isCreatingActivation, setIsCreatingActivation] = useState(false);
  const [assigningRecommendationID, setAssigningRecommendationID] = useState<
    string | null
  >(null);
  const [isSavingCompetencies, setIsSavingCompetencies] = useState(false);
  const [removingSpecialistID, setRemovingSpecialistID] = useState<string | null>(
    null,
  );
  const [activationForm, setActivationForm] =
    useState<ActivationFormState>(emptyActivationForm);
  const [activationResult, setActivationResult] =
    useState<VehicleActivationResponse | null>(null);
  const [activationQrDataUrl, setActivationQrDataUrl] = useState<string | null>(
    null,
  );
  const [activationQrError, setActivationQrError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [activeWorkspaceSection, setActiveWorkspaceSection] = useState('overview');

  const selectedVehicle = useMemo(
    () => vehicles.find((vehicle) => vehicle.id === selectedVehicleID) ?? null,
    [selectedVehicleID, vehicles],
  );
  const selectedCompetencySpecialist = useMemo(
    () =>
      specialists.find(
        (specialist) => specialist.id === selectedCompetencySpecialistID,
      ) ?? null,
    [selectedCompetencySpecialistID, specialists],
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
  const vehiclesByID = useMemo(
    () => new Map(vehicles.map((vehicle) => [vehicle.id, vehicle])),
    [vehicles],
  );
  const specialistsByID = useMemo(
    () => new Map(specialists.map((specialist) => [specialist.id, specialist])),
    [specialists],
  );
  const openServiceRequestCount = useMemo(
    () =>
      serviceRequests.filter((request) =>
        openServiceRequestStatuses.has(request.status),
      ).length,
    [serviceRequests],
  );
  const pendingServiceRequestCount = useMemo(
    () => serviceRequests.filter((request) => request.status === 'pending').length,
    [serviceRequests],
  );
  const activeUserCount = useMemo(
    () => adminUsers.filter((adminUser) => adminUser.is_active).length,
    [adminUsers],
  );
  const inactiveUserCount = adminUsers.length - activeUserCount;
  const requestQueues = useMemo(
    () =>
      requestQueueDefinitions.map((queue) => ({
        ...queue,
        requests: serviceRequests
          .filter((request) => (queue.statuses as readonly string[]).includes(request.status))
          .sort(compareServiceRequests),
      })),
    [serviceRequests],
  );

  function adminUserFilterRequest(filters = adminUserFilters) {
    return {
      role: filters.role
        ? (filters.role as 'vehicle_owner' | 'technical_specialist' | 'administrator')
        : undefined,
      is_active:
        filters.status === 'active'
          ? true
          : filters.status === 'inactive'
            ? false
            : undefined,
      search: filters.search.trim() || undefined,
    };
  }

  async function refreshAdminUsers(filters = adminUserFilters) {
    const loadedUsers = await api.listAdminUsers(token, adminUserFilterRequest(filters));
    setAdminUsers(loadedUsers);
  }

  async function refreshSpecialistDerivedData(loadedSpecialists?: User[]) {
    const nextSpecialists = loadedSpecialists ?? (await api.listAdminSpecialists(token));
    const activeSpecialistIDs = new Set(
      nextSpecialists.map((specialist) => specialist.id),
    );
    const nextCompetencySpecialistID =
      selectedCompetencySpecialistID &&
      activeSpecialistIDs.has(selectedCompetencySpecialistID)
        ? selectedCompetencySpecialistID
        : nextSpecialists[0]?.id ?? null;

    setSpecialists(nextSpecialists);
    setSelectedSpecialistID((current) =>
      current && activeSpecialistIDs.has(current) ? current : '',
    );
    setSelectedCompetencySpecialistID(nextCompetencySpecialistID);
    setServiceRequestSpecialistSelections((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([, specialistID]) =>
          activeSpecialistIDs.has(specialistID),
        ),
      ),
    );

    if (nextCompetencySpecialistID) {
      const loadedCompetencies = await api.listAdminSpecialistCompetencies(
        token,
        nextCompetencySpecialistID,
      );
      setCompetencies(loadedCompetencies);
      setSelectedCompetencyCodes(
        loadedCompetencies.map((competency) => competency.code),
      );
    } else {
      setCompetencies([]);
      setSelectedCompetencyCodes([]);
    }

    if (selectedVehicleID) {
      const [loadedAssignments, loadedRecommendations] = await Promise.all([
        api.listAdminVehicleSpecialists(token, selectedVehicleID),
        api.listAdminRecommendedSpecialists(token, selectedVehicleID),
      ]);
      setAssignments(loadedAssignments);
      setRecommendations(loadedRecommendations);
    } else {
      setAssignments([]);
      setRecommendations([]);
    }
  }

  async function refreshActiveSpecialists() {
    await refreshSpecialistDerivedData();
  }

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
        setSelectedCompetencySpecialistID((current) => {
          if (
            current &&
            loadedSpecialists.some((specialist) => specialist.id === current)
          ) {
            return current;
          }

          return loadedSpecialists[0]?.id ?? null;
        });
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
    let isCurrent = true;
    setIsLoadingAdminUsers(true);
    setError(null);

    api
      .listAdminUsers(token, adminUserFilterRequest())
      .then((loadedUsers) => {
        if (isCurrent) {
          setAdminUsers(loadedUsers);
        }
      })
      .catch((err) => {
        if (isCurrent) {
          setError(err instanceof Error ? err.message : 'Failed to load users');
        }
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoadingAdminUsers(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [adminUserFilters.role, adminUserFilters.search, adminUserFilters.status, token]);

  useEffect(() => {
    let isCurrent = true;
    setIsLoadingServiceRequests(true);
    setError(null);

    api
      .listAdminServiceRequests(token, serviceRequestStatusFilter || undefined)
      .then((loadedRequests) => {
        if (isCurrent) {
          setServiceRequests(loadedRequests);
        }
      })
      .catch((err) => {
        if (isCurrent) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load service requests',
          );
        }
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoadingServiceRequests(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [serviceRequestStatusFilter, token]);

  useEffect(() => {
    if (!selectedVehicleID) {
      setAssignments([]);
      setRecommendations([]);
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
    if (!selectedVehicleID) {
      setRecommendations([]);
      return;
    }

    let isCurrent = true;
    setIsLoadingRecommendations(true);
    setError(null);

    api
      .listAdminRecommendedSpecialists(token, selectedVehicleID)
      .then((loadedRecommendations) => {
        if (isCurrent) {
          setRecommendations(loadedRecommendations);
        }
      })
      .catch((err) => {
        if (isCurrent) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load recommended specialists',
          );
        }
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoadingRecommendations(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [selectedVehicleID, token]);

  useEffect(() => {
    let isCurrent = true;

    if (!activationResult) {
      setActivationQrDataUrl(null);
      setActivationQrError(null);
      return () => {
        isCurrent = false;
      };
    }

    setActivationQrDataUrl(null);
    setActivationQrError(null);
    QRCode.toDataURL(activationResult.activation_uri, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 180,
    })
      .then((dataUrl) => {
        if (isCurrent) {
          setActivationQrDataUrl(dataUrl);
        }
      })
      .catch(() => {
        if (isCurrent) {
          setActivationQrError('Could not generate the QR code image.');
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [activationResult]);

  useEffect(() => {
    if (
      selectedSpecialistID &&
      !availableSpecialists.some((specialist) => specialist.id === selectedSpecialistID)
    ) {
      setSelectedSpecialistID('');
    }
  }, [availableSpecialists, selectedSpecialistID]);

  useEffect(() => {
    if (
      selectedCompetencySpecialistID &&
      !specialists.some(
        (specialist) => specialist.id === selectedCompetencySpecialistID,
      )
    ) {
      setSelectedCompetencySpecialistID(specialists[0]?.id ?? null);
    }
  }, [selectedCompetencySpecialistID, specialists]);

  useEffect(() => {
    if (!selectedCompetencySpecialistID) {
      setCompetencies([]);
      setSelectedCompetencyCodes([]);
      return;
    }

    let isCurrent = true;
    setIsLoadingCompetencies(true);
    setError(null);

    api
      .listAdminSpecialistCompetencies(token, selectedCompetencySpecialistID)
      .then((loadedCompetencies) => {
        if (!isCurrent) {
          return;
        }
        setCompetencies(loadedCompetencies);
        setSelectedCompetencyCodes(
          loadedCompetencies.map((competency) => competency.code),
        );
      })
      .catch((err) => {
        if (isCurrent) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load specialist competencies',
          );
        }
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoadingCompetencies(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [selectedCompetencySpecialistID, token]);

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
      await refreshSpecialistDerivedData(loadedSpecialists);
      const loadedRequests = await api.listAdminServiceRequests(
        token,
        serviceRequestStatusFilter || undefined,
      );
      setServiceRequests(loadedRequests);
      await refreshAdminUsers();
      setAuditLogRefreshKey((current) => current + 1);
      setMessage('Admin data refreshed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh admin data');
    } finally {
      setIsLoading(false);
    }
  }

  async function refreshServiceRequests() {
    const loadedRequests = await api.listAdminServiceRequests(
      token,
      serviceRequestStatusFilter || undefined,
    );
    setServiceRequests(loadedRequests);
  }

  async function handleRefreshAdminUsers() {
    setIsLoadingAdminUsers(true);
    setError(null);
    setMessage(null);
    try {
      await refreshAdminUsers();
      setMessage('User list refreshed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh users');
    } finally {
      setIsLoadingAdminUsers(false);
    }
  }

  function vehicleLabel(vehicleID: string) {
    const vehicle = vehiclesByID.get(vehicleID);
    if (!vehicle) {
      return vehicleID;
    }

    return `${vehicle.brand} ${vehicle.model} - ${vehicle.license_plate ?? vehicle.vin ?? vehicle.id}`;
  }

  function specialistLabel(specialistID?: string | null) {
    if (!specialistID) {
      return 'Not assigned';
    }

    const specialist = specialistsByID.get(specialistID);
    return specialist?.full_name || specialist?.email || specialistID;
  }

  function userRoleLabel(role: string) {
    switch (role) {
      case 'vehicle_owner':
        return 'Vehicle owner';
      case 'technical_specialist':
        return 'Technical specialist';
      case 'administrator':
        return 'Administrator';
      default:
        return role;
    }
  }

  function formatTimestamp(value?: string | null) {
    return value ? new Date(value).toLocaleString() : 'Not set';
  }

  function formatConciseTimestamp(value?: string | null) {
    if (!value) {
      return 'Not set';
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return date.toLocaleString(undefined, {
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  function structuredLabel(value: string) {
    switch (value) {
      case 'engine_diagnostics':
        return 'Engine diagnostics';
      case 'battery_and_electrical':
        return 'Battery and electrical systems';
      case 'vibration_analysis':
        return 'Vibration analysis';
      case 'fuel_system':
        return 'Fuel system';
      case 'general_maintenance':
        return 'General maintenance';
      case 'iot_device_setup':
        return 'IoT device setup';
      case 'engine_temperature':
        return 'Engine temperature';
      case 'battery_voltage':
        return 'Battery voltage';
      case 'vibration_level':
        return 'Vibration level';
      case 'fuel_level':
        return 'Fuel level';
      case 'in_progress':
        return 'In progress';
      default:
        return value
          .split('_')
          .filter(Boolean)
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
          .join(' ');
    }
  }

  function previewText(value: string, maxLength = 140) {
    const normalized = value.trim().replace(/\s+/g, ' ');
    if (normalized.length <= maxLength) {
      return normalized;
    }

    return `${normalized.slice(0, maxLength - 1).trimEnd()}...`;
  }

  function renderRequestCard(request: ServiceRequest) {
    const canAssign = request.status === 'pending' || request.status === 'assigned';
    const canCancel = request.status === 'pending' || request.status === 'assigned';
    const isActing = actingServiceRequestID === request.id;

    return (
      <article
        className={`admin-request-card ${canAssign || canCancel ? 'actionable' : 'readonly'}`}
        key={request.id}
      >
        <div className="admin-request-main">
          <div className="admin-request-heading">
            <div>
              <h3>{request.title}</h3>
              <p className="muted">{vehicleLabel(request.vehicle_id)}</p>
            </div>
            <div className="admin-request-badges">
              <span className={`priority-pill ${request.priority}`}>
                {structuredLabel(request.priority)}
              </span>
              <span className={`status-pill ${request.status}`}>
                {structuredLabel(request.status)}
              </span>
            </div>
          </div>
          <p className="admin-request-description">
            {previewText(request.description)}
          </p>
          <div className="admin-request-time-row">
            <span>Created {formatConciseTimestamp(request.created_at)}</span>
            {request.assigned_at && (
              <span>Assigned {formatConciseTimestamp(request.assigned_at)}</span>
            )}
            {request.started_at && (
              <span>Started {formatConciseTimestamp(request.started_at)}</span>
            )}
            {request.completed_at && (
              <span>Completed {formatConciseTimestamp(request.completed_at)}</span>
            )}
            {request.cancelled_at && (
              <span>Cancelled {formatConciseTimestamp(request.cancelled_at)}</span>
            )}
          </div>
          <div className="admin-request-specialist">
            <span>Specialist</span>
            <strong>{specialistLabel(request.assigned_specialist_id)}</strong>
          </div>
        </div>

        {(canAssign || canCancel) && (
          <div className="admin-request-actions">
            {canAssign && (
              <label>
                Technical specialist
                <select
                  disabled={isActing || specialists.length === 0}
                  value={
                    serviceRequestSpecialistSelections[request.id] ??
                    request.assigned_specialist_id ??
                    ''
                  }
                  onChange={(event) =>
                    setServiceRequestSpecialistSelections((current) => ({
                      ...current,
                      [request.id]: event.target.value,
                    }))
                  }
                >
                  <option value="">Select specialist</option>
                  {specialists.map((specialist) => (
                    <option key={specialist.id} value={specialist.id}>
                      {specialist.full_name || specialist.email}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="button-row compact">
              {canAssign && (
                <button
                  className="primary-button"
                  disabled={isActing || specialists.length === 0}
                  type="button"
                  onClick={() => void handleAssignServiceRequest(request)}
                >
                  {isActing
                    ? 'Saving...'
                    : request.status === 'assigned'
                      ? 'Reassign'
                      : 'Assign'}
                </button>
              )}
              {canCancel && (
                <button
                  className="secondary-button"
                  disabled={isActing}
                  type="button"
                  onClick={() => void handleCancelServiceRequest(request.id)}
                >
                  {isActing ? 'Cancelling...' : 'Cancel'}
                </button>
              )}
            </div>
          </div>
        )}
      </article>
    );
  }

  function userLifecycleErrorMessage(err: unknown, action: PendingUserAction['action']) {
    const fallback =
      action === 'deactivate'
        ? 'Failed to deactivate user'
        : 'Failed to reactivate user';
    const message = err instanceof Error ? err.message : fallback;
    const normalized = message.toLowerCase();

    if (
      normalized.includes('own account') ||
      normalized.includes('self-deactivation') ||
      normalized.includes('deactivate yourself')
    ) {
      return 'You cannot deactivate your own administrator account.';
    }

    if (message === 'user cannot be deactivated') {
      return 'This account cannot be deactivated. A technical specialist may still have assigned or in-progress work, or the account is protected by administrator safety rules.';
    }

    return message;
  }

  function updateAdminUserFilter(
    field: keyof AdminUserFilterState,
    value: string,
  ) {
    setAdminUserFilters((current) => ({ ...current, [field]: value }));
    setMessage(null);
  }

  function clearAdminUserFilters() {
    setAdminUserFilters(emptyAdminUserFilters);
    setMessage(null);
  }

  function openUserAction(targetUser: User, action: PendingUserAction['action']) {
    setPendingUserAction({ user: targetUser, action });
    setDeactivationReason('');
    setError(null);
    setMessage(null);
  }

  function closeUserAction() {
    setPendingUserAction(null);
    setDeactivationReason('');
  }

  async function handleConfirmUserAction() {
    if (!pendingUserAction || actingUserID) {
      return;
    }

    const { user: targetUser, action } = pendingUserAction;
    setActingUserID(targetUser.id);
    setError(null);
    setMessage(null);

    try {
      if (action === 'deactivate') {
        await api.deactivateAdminUser(token, targetUser.id, {
          reason: deactivationReason.trim() || undefined,
        });
      } else {
        await api.reactivateAdminUser(token, targetUser.id);
      }

      await Promise.all([refreshAdminUsers(), refreshActiveSpecialists()]);
      setAuditLogRefreshKey((current) => current + 1);
      closeUserAction();
      setMessage(
        action === 'deactivate'
          ? 'User account deactivated.'
          : 'User account reactivated.',
      );
    } catch (err) {
      setError(userLifecycleErrorMessage(err, action));
    } finally {
      setActingUserID(null);
    }
  }

  async function handleAssignServiceRequest(request: ServiceRequest) {
    const specialistID =
      serviceRequestSpecialistSelections[request.id] ??
      request.assigned_specialist_id ??
      '';
    if (!specialistID) {
      setError('Select an active technical specialist first.');
      return;
    }

    setActingServiceRequestID(request.id);
    setError(null);
    setMessage(null);
    try {
      await api.assignAdminServiceRequest(token, request.id, specialistID);
      await refreshServiceRequests();
      setServiceRequestSpecialistSelections((current) => ({
        ...current,
        [request.id]: '',
      }));
      setMessage(
        request.status === 'assigned'
          ? 'Service request reassigned.'
          : 'Service request assigned.',
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to assign service request',
      );
    } finally {
      setActingServiceRequestID(null);
    }
  }

  async function handleCancelServiceRequest(requestID: string) {
    setActingServiceRequestID(requestID);
    setError(null);
    setMessage(null);
    try {
      await api.cancelAdminServiceRequest(token, requestID);
      await refreshServiceRequests();
      setMessage('Service request cancelled.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to cancel service request',
      );
    } finally {
      setActingServiceRequestID(null);
    }
  }

  function handleActivationFieldChange(
    field: keyof ActivationFormState,
    value: string,
  ) {
    setActivationForm((current) => ({ ...current, [field]: value }));
    setMessage(null);
  }

  async function handleCreateActivation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isCreatingActivation) {
      return;
    }

    const year = Number(activationForm.year);
    if (!Number.isInteger(year)) {
      setError('Vehicle year must be a whole number.');
      return;
    }

    setIsCreatingActivation(true);
    setError(null);
    setMessage(null);
    setActivationResult(null);

    try {
      const result = await api.createVehicleActivation(token, {
        vin: activationForm.vin,
        brand: activationForm.brand,
        model: activationForm.model,
        year,
        license_plate: activationForm.license_plate,
        device_uid: activationForm.device_uid,
        device_name: activationForm.device_name,
      });
      setActivationResult(result);
      setActivationForm(emptyActivationForm);

      const loadedVehicles = await api.listAdminVehicles(token);
      setVehicles(loadedVehicles);
      setSelectedVehicleID(result.vehicle.id);
      setMessage('Vehicle registered. Share the activation code with the owner.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to register vehicle');
    } finally {
      setIsCreatingActivation(false);
    }
  }

  async function handleCopyActivationText(value: string, label: string) {
    setError(null);
    setMessage(null);
    try {
      await navigator.clipboard.writeText(value);
      setMessage(`${label} copied.`);
    } catch {
      setError(`Could not copy ${label.toLowerCase()}.`);
    }
  }

  function handleToggleCompetency(code: string) {
    setSelectedCompetencyCodes((current) =>
      current.includes(code)
        ? current.filter((item) => item !== code)
        : [...current, code],
    );
  }

  async function handleSaveCompetencies() {
    if (!selectedCompetencySpecialistID) {
      return;
    }

    setIsSavingCompetencies(true);
    setError(null);
    setMessage(null);
    try {
      const savedCompetencies = await api.replaceAdminSpecialistCompetencies(
        token,
        selectedCompetencySpecialistID,
        selectedCompetencyCodes,
      );
      setCompetencies(savedCompetencies);
      setSelectedCompetencyCodes(
        savedCompetencies.map((competency) => competency.code),
      );
      setMessage('Specialist competencies saved.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to save specialist competencies',
      );
    } finally {
      setIsSavingCompetencies(false);
    }
  }

  async function handleAssign(specialistID = selectedSpecialistID) {
    if (!selectedVehicleID || !specialistID) {
      return;
    }

    setIsAssigning(true);
    setAssigningRecommendationID(specialistID);
    setError(null);
    setMessage(null);
    try {
      await api.assignAdminVehicleSpecialist(
        token,
        selectedVehicleID,
        specialistID,
      );
      const [loadedAssignments, loadedRecommendations] = await Promise.all([
        api.listAdminVehicleSpecialists(token, selectedVehicleID),
        api.listAdminRecommendedSpecialists(token, selectedVehicleID),
      ]);
      setAssignments(loadedAssignments);
      setRecommendations(loadedRecommendations);
      setSelectedSpecialistID('');
      setMessage('Technical specialist assigned to vehicle.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to assign technical specialist',
      );
    } finally {
      setIsAssigning(false);
      setAssigningRecommendationID(null);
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
      const loadedRecommendations = await api.listAdminRecommendedSpecialists(
        token,
        selectedVehicleID,
      );
      setRecommendations(loadedRecommendations);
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
    <WorkspaceShell
      eyebrow="Autonexis administration"
      title="Administrator workspace"
      description="Manage vehicle onboarding, assignments, users, service requests, and audit history."
      userEmail={user.email}
      userRole={user.role}
      sections={adminWorkspaceSections}
      activeSection={activeWorkspaceSection}
      onSectionChange={setActiveWorkspaceSection}
      onOpenAccount={onOpenAccount}
      onLogout={onLogout}
      accountLabel={accountMessages.button}
      metrics={[
        { label: 'Vehicles', value: vehicles.length },
        { label: 'Technical specialists', value: specialists.length },
        { label: 'Open service requests', value: openServiceRequestCount },
        { label: 'Users in current filter', value: adminUsers.length },
      ]}
    >
      {error && <p className="error-box">{error}</p>}
      {message && <p className="success-box">{message}</p>}

      <WorkspaceSection active={activeWorkspaceSection === 'overview'}>
        <section className="panel admin-overview-panel">
          <div className="panel-header">
            <div>
              <h2>Operational overview</h2>
              <p className="muted">
                A concise snapshot of onboarding, active work, specialist capacity,
                user lifecycle, and audit readiness.
              </p>
            </div>
            <button
              className="secondary-button"
              disabled={isLoading}
              type="button"
              onClick={() => void handleRefresh()}
            >
              {isLoading ? 'Refreshing...' : 'Refresh all'}
            </button>
          </div>

          <div className="admin-overview-grid">
            <article className="admin-overview-card">
              <span className="badge">Vehicle onboarding</span>
              <strong>{vehicles.length}</strong>
              <p className="muted">
                Registered vehicles. New owners connect through the one-time
                activation QR issued by an administrator.
              </p>
              <button
                className="secondary-button"
                type="button"
                onClick={() => setActiveWorkspaceSection('vehicle-onboarding')}
              >
                Register vehicle
              </button>
            </article>

            <article className="admin-overview-card emphasis">
              <span className="badge">Service requests</span>
              <strong>{openServiceRequestCount}</strong>
              <p className="muted">
                Open requests. {pendingServiceRequestCount} need specialist
                assignment.
              </p>
              <button
                className="primary-button"
                type="button"
                onClick={() => setActiveWorkspaceSection('service-requests')}
              >
                Triage requests
              </button>
            </article>

            <article className="admin-overview-card">
              <span className="badge">Specialists</span>
              <strong>{specialists.length}</strong>
              <p className="muted">
                Active technical specialists available for vehicle assignments and
                service-request routing.
              </p>
              <button
                className="secondary-button"
                type="button"
                onClick={() => setActiveWorkspaceSection('specialist-assignments')}
              >
                Match specialists
              </button>
            </article>

            <article className="admin-overview-card">
              <span className="badge">Users</span>
              <strong>{adminUsers.length}</strong>
              <p className="muted">
                Accounts in the current user filter: {activeUserCount} active,
                {inactiveUserCount} inactive.
              </p>
              <button
                className="secondary-button"
                type="button"
                onClick={() => setActiveWorkspaceSection('users')}
              >
                Manage users
              </button>
            </article>

            <article className="admin-overview-card audit">
              <span className="badge">Audit log</span>
              <strong>Review</strong>
              <p className="muted">
                Administrative user, service-request, and vehicle-activation events
                stay available with actor context and metadata.
              </p>
              <button
                className="secondary-button"
                type="button"
                onClick={() => setActiveWorkspaceSection('audit-log')}
              >
                Open audit log
              </button>
            </article>
          </div>
        </section>
      </WorkspaceSection>

      <WorkspaceSection active={activeWorkspaceSection === 'users'}>
      <section className="panel user-management-panel">
        <div className="panel-header">
          <div>
            <h2>User management</h2>
            <p className="muted">
              Review active and inactive accounts. User records stay intact for
              auditability and historical service data.
            </p>
          </div>
          <button
            className="secondary-button"
            disabled={isLoadingAdminUsers}
            type="button"
            onClick={() => void handleRefreshAdminUsers()}
          >
            {isLoadingAdminUsers ? 'Refreshing...' : 'Refresh users'}
          </button>
        </div>

        <div className="admin-user-summary metric-grid compact">
          <div className="metric-card">
            <span>Users shown</span>
            <strong>{adminUsers.length}</strong>
          </div>
          <div className="metric-card">
            <span>Active</span>
            <strong>{activeUserCount}</strong>
          </div>
          <div className="metric-card">
            <span>Inactive</span>
            <strong>{inactiveUserCount}</strong>
          </div>
        </div>

        <div className="filter-grid" role="search" aria-label="User filters">
          <label>
            Search
            <input
              aria-label="Search users by name or email"
              placeholder="Name or email"
              value={adminUserFilters.search}
              onChange={(event) =>
                updateAdminUserFilter('search', event.target.value)
              }
            />
          </label>
          <label>
            Role
            <select
              aria-label="Filter users by role"
              value={adminUserFilters.role}
              onChange={(event) =>
                updateAdminUserFilter('role', event.target.value)
              }
            >
              {adminUserRoleFilters.map((role) => (
                <option key={role.value} value={role.value}>
                  {role.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select
              aria-label="Filter users by active status"
              value={adminUserFilters.status}
              onChange={(event) =>
                updateAdminUserFilter('status', event.target.value)
              }
            >
              {adminUserStatusFilters.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </select>
          </label>
          <button
            className="secondary-button"
            type="button"
            onClick={clearAdminUserFilters}
          >
            Clear filters
          </button>
        </div>

        {pendingUserAction && (
          <div className="inline-confirmation" role="dialog" aria-live="polite">
            <div>
              <span className="badge">
                {pendingUserAction.action === 'deactivate'
                  ? 'Confirm deactivate'
                  : 'Confirm reactivate'}
              </span>
              <h3>
                {pendingUserAction.user.full_name || pendingUserAction.user.email}
              </h3>
              <p className="muted">{pendingUserAction.user.email}</p>
              {pendingUserAction.action === 'deactivate' ? (
                <label>
                  Optional reason
                  <textarea
                    rows={3}
                    value={deactivationReason}
                    onChange={(event) =>
                      setDeactivationReason(event.target.value)
                    }
                    placeholder="Administrative decision"
                  />
                </label>
              ) : (
                <p>
                  Reactivating this account restores normal login and dashboard
                  access for the user.
                </p>
              )}
            </div>
            <div className="confirmation-actions">
              <button
                className={
                  pendingUserAction.action === 'deactivate'
                    ? 'danger-button'
                    : 'primary-button'
                }
                disabled={actingUserID === pendingUserAction.user.id}
                type="button"
                onClick={() => void handleConfirmUserAction()}
              >
                {actingUserID === pendingUserAction.user.id
                  ? 'Saving...'
                  : pendingUserAction.action === 'deactivate'
                    ? 'Deactivate account'
                    : 'Reactivate account'}
              </button>
              <button
                className="secondary-button"
                disabled={actingUserID === pendingUserAction.user.id}
                type="button"
                onClick={closeUserAction}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {isLoadingAdminUsers ? (
          <p className="info-box">Loading users...</p>
        ) : adminUsers.length === 0 ? (
          <div className="empty-state">
            <p>No users match the selected filters.</p>
            <button
              className="secondary-button"
              type="button"
              onClick={() => void handleRefreshAdminUsers()}
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Deactivated</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {adminUsers.map((adminUser) => {
                  const isCurrentAdmin = adminUser.id === user.id;
                  const isActing = actingUserID === adminUser.id;

                  return (
                    <tr key={adminUser.id}>
                      <td>
                        <div className="user-identity">
                          <strong>{adminUser.full_name || adminUser.email}</strong>
                          <small>{adminUser.email}</small>
                          {isCurrentAdmin && <span className="badge">You</span>}
                        </div>
                      </td>
                      <td><span className="badge">{userRoleLabel(adminUser.role)}</span></td>
                      <td>
                        <span
                          className={`status-pill ${
                            adminUser.is_active ? 'active' : 'inactive'
                          }`}
                        >
                          {adminUser.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>{formatTimestamp(adminUser.created_at)}</td>
                      <td>
                        {adminUser.deactivated_at
                          ? formatTimestamp(adminUser.deactivated_at)
                          : 'Not deactivated'}
                      </td>
                      <td>
                        {adminUser.is_active ? (
                          <button
                            className="secondary-button"
                            disabled={isCurrentAdmin || isActing}
                            title={
                              isCurrentAdmin
                                ? 'You cannot deactivate your own administrator account.'
                                : undefined
                            }
                            type="button"
                            onClick={() => openUserAction(adminUser, 'deactivate')}
                          >
                            {isCurrentAdmin
                              ? 'Current account'
                              : isActing
                                ? 'Saving...'
                                : 'Deactivate'}
                          </button>
                        ) : (
                          <button
                            className="primary-button"
                            disabled={isActing}
                            type="button"
                            onClick={() => openUserAction(adminUser, 'reactivate')}
                          >
                            {isActing ? 'Saving...' : 'Reactivate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      </WorkspaceSection>

      <WorkspaceSection active={activeWorkspaceSection === 'audit-log'}>
      <AdminAuditLogPanel token={token} refreshKey={auditLogRefreshKey} />
      </WorkspaceSection>

      <WorkspaceSection active={activeWorkspaceSection === 'service-requests'}>
        <section className="panel admin-service-requests-panel">
          <div className="panel-header">
            <div>
              <h2>Vehicle service requests</h2>
              <p className="muted">
                Review owner requests, assign technical specialists, and cancel
                pending work when needed.
              </p>
            </div>
            <label className="select-label compact-select">
              Status
              <select
                disabled={isLoadingServiceRequests}
                value={serviceRequestStatusFilter}
                onChange={(event) => {
                  setServiceRequestStatusFilter(event.target.value);
                  setMessage(null);
                }}
              >
                {serviceRequestStatuses.map((status) => (
                  <option key={status.value} value={status.value}>
                    {status.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="admin-request-summary metric-grid compact">
            <div className="metric-card">
              <span>Needs assignment</span>
              <strong>{pendingServiceRequestCount}</strong>
            </div>
            <div className="metric-card">
              <span>Open</span>
              <strong>{openServiceRequestCount}</strong>
            </div>
            <div className="metric-card">
              <span>Loaded</span>
              <strong>{serviceRequests.length}</strong>
            </div>
          </div>

          {isLoadingServiceRequests ? (
            <p className="info-box">Loading service requests...</p>
          ) : serviceRequests.length === 0 ? (
            <p className="empty-state">
              No service requests match the selected filter.
            </p>
          ) : (
            <div className="admin-request-queues">
              {requestQueues.map((queue) => (
                <section className="admin-request-queue" key={queue.id}>
                  <div className="admin-request-queue-header">
                    <div>
                      <h3>{queue.title}</h3>
                      <p className="muted">{queue.description}</p>
                    </div>
                    <span className="badge">{queue.requests.length}</span>
                  </div>

                  {queue.requests.length === 0 ? (
                    <p className="empty-state compact-empty">
                      No requests in this queue.
                    </p>
                  ) : (
                    <div className="list-stack">
                      {queue.requests.map((request) => renderRequestCard(request))}
                    </div>
                  )}
                </section>
              ))}
            </div>
          )}
        </section>
      </WorkspaceSection>
      <WorkspaceSection active={activeWorkspaceSection === 'vehicle-onboarding'}>
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Register vehicle</h2>
            <p className="muted">
              Register the vehicle and IoT device, then hand the owner a one-time
              vehicle activation QR for the Android app.
            </p>
          </div>
        </div>

        <div className="admin-onboarding-steps">
          <article>
            <span className="badge">1</span>
            <strong>Vehicle + device</strong>
            <p className="muted">
              The backend creates an unclaimed vehicle and inactive IoT device.
            </p>
          </article>
          <article>
            <span className="badge">2</span>
            <strong>Default thresholds</strong>
            <p className="muted">
              Temperature, battery, vibration, and RPM thresholds are prepared.
            </p>
          </article>
          <article>
            <span className="badge">3</span>
            <strong>Owner activation</strong>
            <p className="muted">
              The owner scans this vehicle QR in Android. It is different from the
              APK download QR used to install the app.
            </p>
          </article>
        </div>

        <form className="form-grid admin-onboarding-form" onSubmit={(event) => void handleCreateActivation(event)}>
          <div className="two-column">
            <label>
              VIN
              <input
                required
                disabled={isCreatingActivation}
                value={activationForm.vin}
                onChange={(event) =>
                  handleActivationFieldChange('vin', event.target.value)
                }
              />
            </label>
            <label>
              License plate
              <input
                required
                disabled={isCreatingActivation}
                value={activationForm.license_plate}
                onChange={(event) =>
                  handleActivationFieldChange('license_plate', event.target.value)
                }
              />
            </label>
          </div>

          <div className="two-column">
            <label>
              Brand
              <input
                required
                disabled={isCreatingActivation}
                value={activationForm.brand}
                onChange={(event) =>
                  handleActivationFieldChange('brand', event.target.value)
                }
              />
            </label>
            <label>
              Model
              <input
                required
                disabled={isCreatingActivation}
                value={activationForm.model}
                onChange={(event) =>
                  handleActivationFieldChange('model', event.target.value)
                }
              />
            </label>
          </div>

          <div className="two-column">
            <label>
              Year
              <input
                required
                disabled={isCreatingActivation}
                min="1900"
                max="2100"
                type="number"
                value={activationForm.year}
                onChange={(event) =>
                  handleActivationFieldChange('year', event.target.value)
                }
              />
            </label>
            <label>
              Device UID
              <input
                required
                disabled={isCreatingActivation}
                value={activationForm.device_uid}
                onChange={(event) =>
                  handleActivationFieldChange('device_uid', event.target.value)
                }
              />
            </label>
          </div>

          <label>
            Device name
            <input
              required
              disabled={isCreatingActivation}
              value={activationForm.device_name}
              onChange={(event) =>
                handleActivationFieldChange('device_name', event.target.value)
              }
            />
          </label>

          <button
            className="primary-button"
            disabled={isCreatingActivation}
            type="submit"
          >
            {isCreatingActivation ? 'Registering...' : 'Register vehicle'}
          </button>
        </form>

        {activationResult && (
          <div className="activation-package-card">
            <div className="activation-package-main">
              <span className="badge">Activation package - displayed once</span>
              <h3>
                {activationResult.vehicle.brand} {activationResult.vehicle.model}
              </h3>
              <div className="activation-detail-grid">
                <span>
                  Vehicle
                  <strong>
                    {activationResult.vehicle.license_plate ??
                      activationResult.vehicle.vin ??
                      activationResult.vehicle.id}
                  </strong>
                </span>
                <span>
                  Device UID
                  <strong>{activationResult.device.device_uid}</strong>
                </span>
                <span>
                  Expires
                  <strong>{formatConciseTimestamp(activationResult.expires_at)}</strong>
                </span>
              </div>
              <div className="activation-code-box">
                <span>One-time activation code</span>
                <strong>{activationResult.activation_code}</strong>
              </div>
              <p className="muted">
                Give this code or QR to the owner after the IoT module is registered.
                The vehicle activation QR connects one specific vehicle; it is not
                the Android APK download QR.
              </p>
              <div className="button-row compact">
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() =>
                    void handleCopyActivationText(
                      activationResult.activation_code,
                      'Activation code',
                    )
                  }
                >
                  Copy activation code
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() =>
                    void handleCopyActivationText(
                      activationResult.activation_uri,
                      'Activation link',
                    )
                  }
                >
                  Copy activation link
                </button>
              </div>
            </div>
            <div className="activation-qr-box activation-package-qr">
              {activationQrDataUrl ? (
                <img alt="Vehicle activation QR code" src={activationQrDataUrl} />
              ) : activationQrError ? (
                <p className="error-box inline">{activationQrError}</p>
              ) : (
                <p className="muted">Generating QR code...</p>
              )}
            </div>
          </div>
        )}
      </section>
      </WorkspaceSection>

      <WorkspaceSection active={activeWorkspaceSection === 'specialist-assignments'}>
      <div className="dashboard-grid admin-assignment-grid">
        <div className="side-column">
          <section className="panel">
            <h2>Vehicle matching</h2>
            {vehicles.length === 0 ? (
              <p className="empty-state">No vehicles are registered yet.</p>
            ) : (
              <div className="list-stack">
                {vehicles.map((vehicle) => (
                  <button
                    className={
                      selectedVehicleID === vehicle.id
                        ? 'list-item admin-vehicle-item selected'
                        : 'list-item admin-vehicle-item'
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
                No active technical specialists are available for assignment yet.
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

          <section className="panel">
            <div className="panel-header">
              <div>
                <h2>Specialist competencies</h2>
                <p className="muted">
                  Positive strong sides used later for recommendation logic based
                  on vehicle alerts.
                </p>
              </div>
              {isLoadingCompetencies && <span className="badge">Refreshing</span>}
            </div>

            <label className="select-label">
              Technical specialist
              <select
                disabled={specialists.length === 0 || isSavingCompetencies}
                value={selectedCompetencySpecialistID ?? ''}
                onChange={(event) => {
                  setSelectedCompetencySpecialistID(event.target.value || null);
                  setMessage(null);
                }}
              >
                <option value="">Select specialist</option>
                {specialists.map((specialist) => (
                  <option key={specialist.id} value={specialist.id}>
                    {specialist.email}
                  </option>
                ))}
              </select>
            </label>

            {selectedCompetencySpecialist ? (
              <div className="checkbox-grid">
                {supportedCompetencies.map((competency) => (
                  <label className="checkbox-card" key={competency.code}>
                    <input
                      checked={selectedCompetencyCodes.includes(competency.code)}
                      disabled={isSavingCompetencies}
                      type="checkbox"
                      onChange={() => handleToggleCompetency(competency.code)}
                    />
                    <span>
                      <strong>{competency.name}</strong>
                      <small>{structuredLabel(competency.code)}</small>
                    </span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="empty-state">
                Select a technical specialist to view and edit competencies.
              </p>
            )}

            <button
              className="primary-button"
              disabled={!selectedCompetencySpecialistID || isSavingCompetencies}
              type="button"
              onClick={() => void handleSaveCompetencies()}
            >
              {isSavingCompetencies ? 'Saving...' : 'Save competencies'}
            </button>
          </section>
        </div>

        <div className="main-column">
          <section className="panel">
            <div className="panel-header">
              <div>
                <h2>Selected vehicle</h2>
                {selectedVehicle ? (
                  <p className="muted">
                    {selectedVehicle.brand} {selectedVehicle.model} ({selectedVehicle.license_plate ?? 'No plate'})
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
            <div className="panel-header">
              <div>
                <h2>Recommended specialists</h2>
                <p className="muted">
                  Rule-based advisory ranking from active alerts and positive
                  specialist competencies. Administrator makes the final assignment.
                </p>
              </div>
              {isLoadingRecommendations && <span className="badge">Refreshing</span>}
            </div>

            {recommendations.length === 0 ? (
              <p className="empty-state">
                No recommendations are available for this vehicle yet.
              </p>
            ) : (
              <div className="list-stack">
                {recommendations.map((recommendation) => (
                  <div className="recommendation-card" key={recommendation.specialist.id}>
                    <div>
                      <div className="alert-title-row">
                        <strong>{recommendation.specialist.email}</strong>
                        <span className="badge">Score {recommendation.score}</span>
                        {recommendation.already_assigned && (
                          <span className="status-pill normal">Assigned</span>
                        )}
                      </div>
                      <p className="muted">
                        Active assignments:{' '}
                        {recommendation.active_assignment_count}
                      </p>
                      <p>
                        <strong>Matched competencies:</strong>{' '}
                        {recommendation.matched_competencies.length > 0
                          ? recommendation.matched_competencies.map(structuredLabel).join(', ')
                          : 'No direct matches'}
                      </p>
                      <p>
                        <strong>All competencies:</strong>{' '}
                        {recommendation.competencies.length > 0
                          ? recommendation.competencies
                              .map((competency) => competency.name)
                              .join(', ')
                          : 'No competencies configured'}
                      </p>
                      {recommendation.reasons.length > 0 && (
                        <ul className="reason-list">
                          {recommendation.reasons.map((reason) => (
                            <li key={reason}>{reason}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <button
                      className="primary-button"
                      disabled={
                        recommendation.already_assigned ||
                        assigningRecommendationID === recommendation.specialist.id
                      }
                      type="button"
                      onClick={() =>
                        void handleAssign(recommendation.specialist.id)
                      }
                    >
                      {recommendation.already_assigned
                        ? 'Already assigned'
                        : assigningRecommendationID === recommendation.specialist.id
                          ? 'Assigning...'
                          : 'Assign'}
                    </button>
                  </div>
                ))}
              </div>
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
              Role editing, administrator provisioning, anonymization workflows, and
              specialist threshold editing are intentionally left for later steps.
              No threshold editing is available in this dashboard foundation.
            </p>
          </section>
        </div>
      </div>
      </WorkspaceSection>
    </WorkspaceShell>
  );
}
