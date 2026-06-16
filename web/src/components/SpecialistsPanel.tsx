import { type FormEvent, useState } from 'react';
import type { SpecialistAssignment } from '../api/types';

type Props = {
  assignments: SpecialistAssignment[];
  isLoading: boolean;
  isSubmitting: boolean;
  removingSpecialistID: string | null;
  disabled: boolean;
  onAssign: (email: string) => Promise<void>;
  onRemove: (specialistID: string) => Promise<void>;
};

export function SpecialistsPanel({
  assignments,
  isLoading,
  isSubmitting,
  removingSpecialistID,
  disabled,
  onAssign,
  onRemove,
}: Props) {
  const [email, setEmail] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await onAssign(email);
    setEmail('');
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>Technical specialists</h2>
          <p className="muted">
            Specialists assigned to this vehicle can view its status and
            thresholds. Threshold editing is planned for a later, safer role
            workflow. In the final system, specialist assignment is managed by
            administrators; this owner panel remains available for the current
            demonstration flow.
          </p>
        </div>
        {isLoading && <span className="badge">Refreshing</span>}
      </div>

      <form className="form-grid" onSubmit={handleSubmit}>
        <label>
          Specialist email
          <input
            disabled={disabled || isSubmitting}
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="specialist@example.com"
            required
          />
        </label>
        <button
          className="primary-button"
          disabled={disabled || isSubmitting}
          type="submit"
        >
          {isSubmitting ? 'Assigning...' : 'Assign specialist'}
        </button>
      </form>

      {assignments.length === 0 ? (
        <p className="empty-state">No specialists assigned to this vehicle.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Email</th>
                <th>Name</th>
                <th>Role</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {assignments.map((assignment) => (
                <tr key={assignment.id}>
                  <td>{assignment.specialist.email}</td>
                  <td>{assignment.specialist.full_name}</td>
                  <td>{assignment.specialist.role}</td>
                  <td>
                    <button
                      className="secondary-button"
                      disabled={removingSpecialistID === assignment.specialist_id}
                      type="button"
                      onClick={() => void onRemove(assignment.specialist_id)}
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
  );
}
