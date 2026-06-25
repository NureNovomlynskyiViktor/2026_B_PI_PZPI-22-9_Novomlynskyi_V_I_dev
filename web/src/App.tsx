import { useEffect, useState } from 'react';
import { api } from './api/client';
import type { AuthResponse, User } from './api/types';
import { AdminDashboard } from './components/AdminDashboard';
import { AccountMethodsPanel } from './components/account/AccountMethodsPanel';
import { AuthScreen } from './components/AuthScreen';
import { Dashboard } from './components/Dashboard';
import { OwnerMobileOnboarding } from './components/OwnerMobileOnboarding';
import { LandingPage } from './components/public';
import { SpecialistDashboard } from './components/SpecialistDashboard';
import {
  getCurrentPublicPath,
  navigatePublic,
  normalizePublicPath,
  type PublicPath,
} from './navigation/publicNavigation';

const tokenStorageKey = 'autonexis_access_token';
const enableOwnerWebDashboard = import.meta.env.VITE_ENABLE_OWNER_WEB_DASHBOARD === 'true';

export function App() {
  const [publicPath, setPublicPath] = useState<PublicPath>(() => getCurrentPublicPath());
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(tokenStorageKey),
  );
  const [user, setUser] = useState<User | null>(null);
  const [isLoadingUser, setIsLoadingUser] = useState(false);
  const [isAccountPanelOpen, setIsAccountPanelOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function handleLocationChange() {
      setPublicPath(getCurrentPublicPath());
    }

    window.addEventListener('popstate', handleLocationChange);
    return () => window.removeEventListener('popstate', handleLocationChange);
  }, []);

  useEffect(() => {
    if (!token) {
      normalizePublicPath();
      setPublicPath(getCurrentPublicPath());
    }
  }, [token]);

  useEffect(() => {
    if (!token) {
      setUser(null);
      return;
    }

    let isCurrent = true;
    setIsLoadingUser(true);
    setError(null);

    api
      .me(token)
      .then((currentUser) => {
        if (isCurrent) {
          setUser(currentUser);
        }
      })
      .catch((err) => {
        if (!isCurrent) {
          return;
        }
        localStorage.removeItem(tokenStorageKey);
        setToken(null);
        setUser(null);
        setError(err instanceof Error ? err.message : 'Failed to load user');
        navigatePublic('/login', { replace: true });
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoadingUser(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [token]);

  function handleAuthenticated(response: AuthResponse) {
    localStorage.setItem(tokenStorageKey, response.access_token);
    setToken(response.access_token);
    setUser(response.user);
  }

  function handleLogout() {
    localStorage.removeItem(tokenStorageKey);
    setIsAccountPanelOpen(false);
    setToken(null);
    setUser(null);
    navigatePublic('/login', { replace: true });
  }

  if (!token) {
    return publicPath === '/login' ? (
      <AuthScreen onAuthenticated={handleAuthenticated} />
    ) : (
      <LandingPage />
    );
  }

  if (isLoadingUser && !user) {
    return (
      <main className="auth-layout">
        <section className="auth-card">
          <p className="eyebrow">Autonexis</p>
          <h1>Loading workspace...</h1>
          <p className="muted">Checking your role and access permissions.</p>
        </section>
      </main>
    );
  }

  if (error && !user) {
    return (
      <main className="auth-layout">
        <section className="auth-card">
          <p className="eyebrow">Autonexis</p>
          <h1>Session error</h1>
          <p className="error-box">{error}</p>
          <button className="primary-button" type="button" onClick={handleLogout}>
            Back to login
          </button>
        </section>
      </main>
    );
  }

  if (!user) {
    return null;
  }

  if (user.role === 'technical_specialist') {
    return (
      <>
        <SpecialistDashboard
          token={token}
          user={user}
          onLogout={handleLogout}
          onOpenAccount={() => setIsAccountPanelOpen(true)}
        />
        {isAccountPanelOpen && (
          <AccountMethodsPanel
            token={token}
            user={user}
            onClose={() => setIsAccountPanelOpen(false)}
          />
        )}
      </>
    );
  }

  if (user.role === 'administrator') {
    return (
      <>
        <AdminDashboard
          token={token}
          user={user}
          onLogout={handleLogout}
          onOpenAccount={() => setIsAccountPanelOpen(true)}
        />
        {isAccountPanelOpen && (
          <AccountMethodsPanel
            token={token}
            user={user}
            onClose={() => setIsAccountPanelOpen(false)}
          />
        )}
      </>
    );
  }

  if (enableOwnerWebDashboard) {
    return (
      <>
        <Dashboard
          token={token}
          onLogout={handleLogout}
          onOpenAccount={() => setIsAccountPanelOpen(true)}
        />
        {isAccountPanelOpen && (
          <AccountMethodsPanel
            token={token}
            user={user}
            onClose={() => setIsAccountPanelOpen(false)}
          />
        )}
      </>
    );
  }

  return (
    <>
      <OwnerMobileOnboarding
        user={user}
        onLogout={handleLogout}
        onOpenAccount={() => setIsAccountPanelOpen(true)}
      />
      {isAccountPanelOpen && (
        <AccountMethodsPanel
          token={token}
          user={user}
          onClose={() => setIsAccountPanelOpen(false)}
        />
      )}
    </>
  );
}
