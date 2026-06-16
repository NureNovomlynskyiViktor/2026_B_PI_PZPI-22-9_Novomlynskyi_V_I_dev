import type { User } from '../api/types';

type Props = {
  user: User;
  onLogout: () => void;
};

export function AdminDashboard({ user, onLogout }: Props) {
  return (
    <main className="dashboard">
      <header className="topbar">
        <div>
          <p className="eyebrow">Autonexis administration</p>
          <h1>Administration foundation</h1>
        </div>
        <div className="user-card">
          <span>{user.email}</span>
          <strong>{user.role}</strong>
          <button className="secondary-button" type="button" onClick={onLogout}>
            Logout
          </button>
        </div>
      </header>

      <section className="panel">
        <h2>Planned administrator functions</h2>
        <p className="muted">
          This placeholder marks the future web workspace for administrator
          workflows. The current backend already separates roles, but full admin
          management is intentionally left for a later step.
        </p>
        <div className="metric-grid">
          <div className="metric-card">
            <span>User and role management</span>
            <strong>Planned</strong>
          </div>
          <div className="metric-card">
            <span>Specialist assignment oversight</span>
            <strong>Planned</strong>
          </div>
          <div className="metric-card">
            <span>System recommendations</span>
            <strong>Planned</strong>
          </div>
        </div>
      </section>
    </main>
  );
}
