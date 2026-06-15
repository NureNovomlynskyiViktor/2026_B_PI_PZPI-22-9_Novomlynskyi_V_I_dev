import { useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { Dashboard } from './components/Dashboard';
import type { AuthResponse } from './api/types';

const tokenStorageKey = 'autonexis_access_token';

export function App() {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(tokenStorageKey),
  );

  function handleAuthenticated(response: AuthResponse) {
    localStorage.setItem(tokenStorageKey, response.access_token);
    setToken(response.access_token);
  }

  function handleLogout() {
    localStorage.removeItem(tokenStorageKey);
    setToken(null);
  }

  if (!token) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  return <Dashboard token={token} onLogout={handleLogout} />;
}
