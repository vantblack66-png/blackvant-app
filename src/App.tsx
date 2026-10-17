import { useEffect, useRef } from 'react';
import { LandingPage } from './pages/LandingPage';
import { DashboardPage } from './pages/DashboardPage';
import { TreasuryPage } from './pages/TreasuryPage';
import { AlphaVaultPage } from './pages/AlphaVaultPage';
import { AuthScreen } from './components/AuthScreen';
import LoadingScreen from './components/LoadingScreen';
import NotFoundScreen from './components/NotFoundScreen';
import { useAuthStore } from './store/useAuthStore';

/** Normalisasi laluan (buang trailing slash, index.html → /) */
function normalizePath(pathname: string): string {
  if (pathname === '/index.html') return '/';
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}

/** Lencongan halaman penuh (SPA tanpa router) */
function Redirect({ to }: { to: string }) {
  useEffect(() => {
    window.location.replace(to);
  }, [to]);
  return <LoadingScreen />;
}

/**
 * Penghala ringkas:
 *   /        → LandingPage (awam)
 *   /login   → AuthScreen
 *   /app     → DashboardPage (protected)
 *   lain-lain→ NotFoundScreen
 */
function App() {
  const authStatus = useAuthStore((s) => s.status);
  const initAuth = useAuthStore((s) => s.init);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  const path = normalizePath(window.location.pathname);
  const wasUnauthenticated = useRef(false);

  // Selepas login/daftar → sentiasa ke Trading Dashboard (/app),
  // termasuk jika AuthScreen dipaparkan di /treasury atau /alpha-vault.
  useEffect(() => {
    if (authStatus === 'unauthenticated') {
      wasUnauthenticated.current = true;
      return;
    }

    if (
      authStatus === 'authenticated' &&
      wasUnauthenticated.current &&
      (path === '/treasury' || path === '/alpha-vault')
    ) {
      wasUnauthenticated.current = false;
      window.location.replace('/app');
    }
  }, [authStatus, path]);

  // Awam — landing page
  if (path === '/') {
    return <LandingPage />;
  }

  // Log masuk / daftar
  if (path === '/login') {
    if (authStatus === 'loading') return <LoadingScreen />;
    if (authStatus === 'unauthenticated') return <AuthScreen />;
    return <Redirect to="/app" />;
  }

  // Protected — dashboard
  if (path === '/app') {
    if (authStatus === 'loading') return <LoadingScreen />;
    if (authStatus === 'unauthenticated') return <AuthScreen />;
    return <DashboardPage />;
  }

  // Protected — treasury
  if (path === '/treasury') {
    if (authStatus === 'loading') return <LoadingScreen />;
    if (authStatus === 'unauthenticated') return <AuthScreen />;
    return <TreasuryPage />;
  }

  // Protected — alpha vault (auto-trade simulation)
  if (path === '/alpha-vault') {
    if (authStatus === 'loading') return <LoadingScreen />;
    if (authStatus === 'unauthenticated') return <AuthScreen />;
    return <AlphaVaultPage />;
  }

  return <NotFoundScreen />;
}

export default App;
