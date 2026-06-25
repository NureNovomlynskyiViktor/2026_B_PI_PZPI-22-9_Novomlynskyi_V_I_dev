import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, errorMessage, isUnauthorizedError } from '../api/client';
import type { AdminAuditFilters, AdminAuditListResponse } from '../api/types';

const auditPageSize = 25;

const auditActions = [
  { value: '', label: 'All actions' },
  { value: 'user.deactivated', label: 'User deactivated' },
  { value: 'user.reactivated', label: 'User reactivated' },
  { value: 'service_request.assigned', label: 'Service request assigned' },
  { value: 'service_request.reassigned', label: 'Service request reassigned' },
  { value: 'service_request.cancelled', label: 'Service request cancelled' },
  { value: 'vehicle.activation_created', label: 'Vehicle activation created' },
];

type Props = {
  token: string;
  refreshKey: number;
  onSessionExpired: () => void;
};

type FilterDraft = {
  action: string;
  actorSearch: string;
  entityType: string;
  entityID: string;
  dateFrom: string;
  dateTo: string;
};

const emptyDraft: FilterDraft = {
  action: '',
  actorSearch: '',
  entityType: '',
  entityID: '',
  dateFrom: '',
  dateTo: '',
};

export function AdminAuditLogPanel({
  token,
  refreshKey,
  onSessionExpired,
}: Props) {
  const [draft, setDraft] = useState<FilterDraft>(emptyDraft);
  const [appliedFilters, setAppliedFilters] =
    useState<AdminAuditFilters>({});
  const [offset, setOffset] = useState(0);
  const [response, setResponse] = useState<AdminAuditListResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualRefreshKey, setManualRefreshKey] = useState(0);

  const pagination = response?.pagination;
  const rangeLabel = useMemo(() => {
    if (!pagination || pagination.total === 0) {
      return 'No records';
    }

    const start = pagination.offset + 1;
    const end = Math.min(pagination.offset + pagination.limit, pagination.total);
    return `${start}-${end} of ${pagination.total}`;
  }, [pagination]);

  useEffect(() => {
    let isCurrent = true;
    setIsLoading(true);
    setError(null);

    api
      .listAdminAuditLogs(token, {
        ...appliedFilters,
        limit: auditPageSize,
        offset,
      })
      .then((result) => {
        if (isCurrent) {
          setResponse(result);
        }
      })
      .catch((err) => {
        if (isCurrent) {
          if (isUnauthorizedError(err)) {
            onSessionExpired();
            return;
          }

          setError(errorMessage(err, 'Failed to load audit logs'));
        }
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoading(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [appliedFilters, manualRefreshKey, offset, onSessionExpired, refreshKey, token]);

  function updateDraft(field: keyof FilterDraft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    setError(null);
  }

  function handleApply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const filters = buildFilters(draft);
    if (!filters) {
      setError('Check the audit log date filters.');
      return;
    }

    setAppliedFilters(filters);
    setOffset(0);
    setError(null);
  }

  function handleClear() {
    setDraft(emptyDraft);
    setAppliedFilters({});
    setOffset(0);
    setError(null);
  }

  function handleRefresh() {
    setManualRefreshKey((current) => current + 1);
    setError(null);
  }

  return (
    <section className="panel audit-log-panel">
      <div className="panel-header">
        <div>
          <h2>Administrative audit log</h2>
          <p className="muted">
            Review administrator lifecycle events with actor context and metadata.
          </p>
        </div>
        <button
          className="secondary-button"
          disabled={isLoading}
          type="button"
          onClick={handleRefresh}
        >
          {isLoading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      <form
        className="audit-filter-grid"
        aria-label="Audit log filters"
        onSubmit={handleApply}
      >
        <label>
          Action
          <select
            value={draft.action}
            onChange={(event) => updateDraft('action', event.target.value)}
          >
            {auditActions.map((action) => (
              <option key={action.value} value={action.value}>
                {action.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Actor search
          <input
            placeholder="Name or email"
            value={draft.actorSearch}
            onChange={(event) => updateDraft('actorSearch', event.target.value)}
          />
        </label>
        <label>
          Entity type
          <input
            placeholder="user"
            value={draft.entityType}
            onChange={(event) => updateDraft('entityType', event.target.value)}
          />
        </label>
        <label>
          Entity ID
          <input
            placeholder="Related entity ID"
            value={draft.entityID}
            onChange={(event) => updateDraft('entityID', event.target.value)}
          />
        </label>
        <label>
          Date from
          <input
            type="datetime-local"
            value={draft.dateFrom}
            onChange={(event) => updateDraft('dateFrom', event.target.value)}
          />
        </label>
        <label>
          Date to
          <input
            type="datetime-local"
            value={draft.dateTo}
            onChange={(event) => updateDraft('dateTo', event.target.value)}
          />
        </label>
        <div className="audit-filter-actions">
          <button className="primary-button" disabled={isLoading} type="submit">
            Apply filters
          </button>
          <button
            className="secondary-button"
            disabled={isLoading}
            type="button"
            onClick={handleClear}
          >
            Clear filters
          </button>
        </div>
      </form>

      {error && <p className="error-box">{error}</p>}

      {isLoading ? (
        <p className="info-box">Loading audit logs...</p>
      ) : response && response.items.length === 0 ? (
        <p className="empty-state">No audit log records match the filters.</p>
      ) : response ? (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Timestamp</th>
                  <th>Metadata</th>
                </tr>
              </thead>
              <tbody>
                {response.items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      {item.actor ? (
                        <div className="user-identity">
                          <strong>
                            {item.actor.full_name || item.actor.email}
                          </strong>
                          <small>{item.actor.email}</small>
                          <span className="badge">
                            {roleLabel(item.actor.role)}
                          </span>
                        </div>
                      ) : (
                        <span className="muted">Deleted or unknown actor</span>
                      )}
                    </td>
                    <td>
                      <span className="status-pill active">
                        {actionLabel(item.action)}
                      </span>
                    </td>
                    <td>
                      <strong>{entityLabel(item.entity_type)}</strong>
                      <small>{item.entity_id ?? 'No entity ID'}</small>
                    </td>
                    <td>{new Date(item.created_at).toLocaleString()}</td>
                    <td>
                      <details className="metadata-details">
                        <summary>View JSON</summary>
                        <pre>{JSON.stringify(item.metadata ?? {}, null, 2)}</pre>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pagination-row">
            <span className="muted">{rangeLabel}</span>
            <div className="button-row compact">
              <button
                className="secondary-button"
                disabled={isLoading || offset === 0}
                type="button"
                onClick={() =>
                  setOffset((current) => Math.max(0, current - auditPageSize))
                }
              >
                Previous
              </button>
              <button
                className="secondary-button"
                disabled={isLoading || !response.pagination.has_more}
                type="button"
                onClick={() => setOffset((current) => current + auditPageSize)}
              >
                Next
              </button>
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}

function buildFilters(draft: FilterDraft): AdminAuditFilters | null {
  const filters: AdminAuditFilters = {};

  if (draft.action) {
    filters.action = draft.action;
  }
  if (draft.actorSearch.trim()) {
    filters.actor_search = draft.actorSearch.trim();
  }
  if (draft.entityType.trim()) {
    filters.entity_type = draft.entityType.trim();
  }
  if (draft.entityID.trim()) {
    filters.entity_id = draft.entityID.trim();
  }
  if (draft.dateFrom) {
    const value = toRFC3339(draft.dateFrom);
    if (!value) {
      return null;
    }
    filters.date_from = value;
  }
  if (draft.dateTo) {
    const value = toRFC3339(draft.dateTo);
    if (!value) {
      return null;
    }
    filters.date_to = value;
  }

  return filters;
}

function toRFC3339(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toISOString();
}

function actionLabel(action: string) {
  switch (action) {
    case 'user.deactivated':
      return 'User deactivated';
    case 'user.reactivated':
      return 'User reactivated';
    case 'service_request.assigned':
      return 'Service request assigned';
    case 'service_request.reassigned':
      return 'Service request reassigned';
    case 'service_request.cancelled':
      return 'Service request cancelled';
    case 'vehicle.activation_created':
      return 'Vehicle activation created';
    default:
      return action;
  }
}

function entityLabel(entityType: string) {
  switch (entityType) {
    case 'service_request':
      return 'Service request';
    case 'user':
      return 'User';
    case 'vehicle':
      return 'Vehicle';
    default:
      return entityType
        .split('_')
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
  }
}

function roleLabel(role: string) {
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
