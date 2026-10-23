import React from 'react';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import { useThemeStore } from '../store/useThemeStore';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * Salinan fallback jika store bahasa sendiri gagal dimuatkan. Boundary tidak
 * boleh bergantung pada komponen lain untuk memaparkan pemulihan.
 */
const FALLBACK_COPY: Record<string, string> = {
  'errorBoundary.title': 'Something went wrong',
  'errorBoundary.message':
    'The interface hit an unexpected error. Reload the page to restore the app — your session is safe.',
  'errorBoundary.reload': 'Reload page',
  'errorBoundary.home': 'Home',
};

function safeTranslate(key: string): string {
  try {
    const t = useLangStore.getState().t;
    if (typeof t === 'function') {
      const value = t(key);
      if (typeof value === 'string' && value !== key) return value;
    }
  } catch {
    // Abaikan — guna salinan fallback di bawah.
  }
  return FALLBACK_COPY[key] ?? 'Something went wrong';
}

/**
 * Error Boundary peringkat atas.
 *
 * Menangkap ralat semasa render/lifecycle supaya kegagalan satu komponen
 * tidak mengosongkan seluruh aplikasi (skrin hitam). Ralat masih direkodkan
 * ke console untuk debugging, tetapi pengguna melihat pemulihan yang jelas.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    // Jangan log kunci API atau data sensitif — hanya ralat + komponen.
    console.error('[BlackVant] Uncaught UI error', error, info.componentStack);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) return this.props.children;

    // Jangan bergantung pada pokok komponen di bawah: jika store bahasa
    // turut rosak, `safeTranslate` akan guna teks fallback.
    const t = safeTranslate;
    let isLight = false;
    try {
      isLight = useThemeStore.getState().theme === 'light';
    } catch {
      // store tema tidak tersedia — kekal dark.
    }

    return (
      <div
        className="flex min-h-screen items-center justify-center px-5 py-10"
        style={{ backgroundColor: isLight ? '#F9FAFB' : '#07070A', color: isLight ? '#0F172A' : '#F1F5F9' }}
      >
        <div
          role="alert"
          aria-live="assertive"
          className="w-full max-w-md rounded-2xl border border-white/10 p-6 text-center shadow-2xl"
          style={{ backgroundColor: isLight ? '#FFFFFF' : '#151821' }}
        >
          <span
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-full"
            style={{ backgroundColor: 'rgba(255,184,0,0.12)', color: '#FFB800' }}
          >
            <AlertTriangle size={22} strokeWidth={1.8} />
          </span>

          <h1 className="mt-4 font-display text-xl font-semibold">
            {t('errorBoundary.title')}
          </h1>
          <p className="mt-2 text-sm leading-relaxed" style={{ color: isLight ? 'rgba(15,23,42,0.65)' : 'rgba(245,245,247,0.65)' }}>
            {t('errorBoundary.message')}
          </p>

          {import.meta.env.DEV && this.state.error && (
            <pre className="mt-4 max-h-32 overflow-auto rounded-lg border border-white/10 p-3 text-left font-mono text-[10px] leading-relaxed" style={{ color: '#FF8A8A' }}>
              {this.state.error.message}
            </pre>
          )}

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90"
              style={{ backgroundColor: '#FFB800', color: '#07070A' }}
            >
              <RefreshCw size={15} strokeWidth={2} />
              {t('errorBoundary.reload')}
            </button>
            <a
              href="/"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium transition-colors hover:bg-white/5"
              style={{ color: isLight ? '#0F172A' : '#F5F5F7' }}
            >
              <Home size={15} strokeWidth={1.8} />
              {t('errorBoundary.home')}
            </a>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
