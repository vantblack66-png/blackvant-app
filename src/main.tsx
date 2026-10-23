import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary'
import { captureReferralFromUrl } from './lib/referral'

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
  wrapper.style.cssText =
    'min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#0B1120;color:#F5F5F7;font-family:Inter,system-ui,sans-serif;text-align:center';
  wrapper.innerHTML =
    '<div style="max-width:420px">' +
    '<h1 style="font-size:20px;font-weight:600;margin:0">Something went wrong</h1>' +
    '<p style="margin:10px 0 18px;color:rgba(245,245,247,.65);font-size:14px;line-height:1.6">The app could not start. Please reload the page.</p>' +
    '<button type="button" id="bv-boot-reload" style="background:#FFB800;color:#0B1120;border:0;border-radius:8px;padding:10px 18px;font-size:14px;font-weight:600;cursor:pointer">Reload page</button>' +
    '</div>';

  rootElement.replaceChildren(wrapper);
  document.getElementById('bv-boot-reload')?.addEventListener('click', () => window.location.reload());
}

if (rootElement) {
  rootElement.classList.add('dark');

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
