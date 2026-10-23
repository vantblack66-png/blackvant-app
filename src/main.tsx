import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary'
import { captureReferralFromUrl } from './lib/referral'
import { applyTheme, useThemeStore } from './store/useThemeStore'

// Tangkap ?ref=CODE sebelum app render (disimpan untuk pendaftaran).
// Fungsi ini mempunyai try/catch sendiri — ralat storage/history tidak
// boleh menghalang aplikasi daripada dimuatkan.
captureReferralFromUrl();

const rootElement = document.getElementById('root');

/**
 * Fallback terakhir jika React sendiri gagal dimulakan (contoh: root hilang
 * atau createRoot melempar). Memastikan pengguna tidak melihat skrin hitam
 * kosong tanpa sebarang penjelasan.
 */
function renderBootError(error: unknown): void {
  console.error('[BlackVant] Failed to start app', error);
  if (!rootElement) return;

  const wrapper = document.createElement('div');
  wrapper.setAttribute('role', 'alert');
  const theme = useThemeStore.getState().theme;
  const isLight = theme === 'light';
  wrapper.style.cssText =
    `min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:${isLight ? '#F9FAFB' : '#07070A'};color:${isLight ? '#0F172A' : '#F5F5F7'};font-family:Inter,system-ui,sans-serif;text-align:center`;
  wrapper.innerHTML =
    '<div style="max-width:420px">' +
    '<h1 style="font-size:20px;font-weight:600;margin:0">Something went wrong</h1>' +
    `<p style="margin:10px 0 18px;color:${isLight ? 'rgba(15,23,42,.65)' : 'rgba(245,245,247,.65)'};font-size:14px;line-height:1.6">The app could not start. Please reload the page.</p>` +
    '<button type="button" id="bv-boot-reload" style="background:#FFB800;color:#07070A;border:0;border-radius:8px;padding:10px 18px;font-size:14px;font-weight:600;cursor:pointer">Reload page</button>' +
    '</div>';

  rootElement.replaceChildren(wrapper);
  document.getElementById('bv-boot-reload')?.addEventListener('click', () => window.location.reload());
}

if (rootElement) {
  // Apply persisted theme on <html> before React paints.
  applyTheme(useThemeStore.getState().theme);

  try {
    createRoot(rootElement).render(
      <StrictMode>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </StrictMode>,
    );
  } catch (error) {
    renderBootError(error);
  }
} else {
  renderBootError(new Error('Missing #root element'));
}
