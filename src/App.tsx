import { useEffect, useRef } from 'react';
import { LandingPage } from './pages/LandingPage';
import { AboutPage } from './pages/AboutPage';
import { AffiliatePage } from './pages/AffiliatePage';
import { BlogPage } from './pages/BlogPage';
import { BlogPostPage } from './pages/BlogPostPage';
import { DashboardPage } from './pages/DashboardPage';
import { TreasuryPage } from './pages/TreasuryPage';
import { AlphaVaultPage } from './pages/AlphaVaultPage';
import { AuthScreen } from './components/AuthScreen';
import LoadingScreen from './components/LoadingScreen';
import NotFoundScreen from './components/NotFoundScreen';
import { LegalPage } from './pages/LegalPage';
import { AdminPage } from './pages/AdminPage';
import { useAuthStore } from './store/useAuthStore';
import { useLangStore } from './store/useLangStore';
import { applyTheme, useThemeStore } from './store/useThemeStore';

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
 *   /          → BlogPage "The Daily Signal" (awam)
 *   /blog/:slug → BlogPostPage (awam)
 *   /platform  → LandingPage (awam)
 *   /affiliate → AffiliatePage (awam)
 *   /login     → AuthScreen
 *   /app       → DashboardPage (protected)
 *   /admin     → AdminPage (protected, role admin sahaja)
 *   lain-lain  → NotFoundScreen
 */
function App() {
  const authStatus = useAuthStore((s) => s.status);
  const initAuth = useAuthStore((s) => s.init);
  const language = useLangStore((s) => s.language);
  const theme = useThemeStore((s) => s.theme);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  // Kelas `dark` / `light` pada <html> mengawal seluruh tema.
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Atribut lang mesti ikut bahasa aktif (screen reader + SEO)
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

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

  // Awam — homepage kini blog editorial "The Daily Signal"
  if (path === '/') {
    return <BlogPage />;
  }

  // Awam — landing page lama (platform / investor pitch)
  if (path === '/platform') {
    return <LandingPage />;
  }

  // Awam — about
  if (path === '/about') {
    return <AboutPage />;
  }

  // Awam — affiliate programme
  if (path === '/affiliate') {
    return <AffiliatePage />;
  }

  // Laluan blog lama dikekalkan sebagai lencongan ke homepage baharu.
  if (path === '/blog') {
    return <Redirect to="/" />;
  }

  const blogPostMatch = path.match(/^\/blog\/([^/]+)$/);
  if (blogPostMatch) {
    let slug = blogPostMatch[1];
    try {
      slug = decodeURIComponent(slug);
    } catch {
      // Kekalkan slug mentah jika encoding tidak sah.
    }
    return <BlogPostPage key={slug} slug={slug} />;
  }

  // Log masuk / daftar / tukar kata laluan selepas pautan recovery
  if (path === '/login') {
    const isRecovery =
      window.location.search.includes('reset=') || window.location.hash.includes('type=recovery');

    if (authStatus === 'loading') return <LoadingScreen />;
    if (authStatus === 'unauthenticated' || isRecovery) return <AuthScreen />;
    return <Redirect to="/app" />;
  }

  // Dokumen undang-undang (awam)
  if (path === '/privacy') return <LegalPage kind="privacy" />;
  if (path === '/terms') return <LegalPage kind="terms" />;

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

  // Protected — founder console (role admin disemak dalam AdminPage)
  if (path === '/admin') {
    if (authStatus === 'loading') return <LoadingScreen />;
    if (authStatus === 'unauthenticated') return <AuthScreen />;
    return <AdminPage />;
  }

  return <NotFoundScreen />;
}

export default App;
