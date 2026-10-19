import React, { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useLangStore } from '../store/useLangStore';
import { useSeo } from '../hooks/useSeo';
import { LanguageMenu } from './LanguageMenu';

type Mode = 'login' | 'signup' | 'reset' | 'newpass';

/** Adakah URL ini datang dari pautan recovery Supabase? */
function isRecoveryLink(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.has('reset') || window.location.hash.includes('type=recovery');
}

/**
 * Skrin log masuk / daftar / reset kata laluan.
 * Semua teks melalui t() — 4 bahasa.
 */
export const AuthScreen: React.FC = () => {
  const { t } = useLangStore();
  const pending = useAuthStore((s) => s.pending);
  const errorCode = useAuthStore((s) => s.errorCode);
  const infoCode = useAuthStore((s) => s.infoCode);
  const status = useAuthStore((s) => s.status);
  const signIn = useAuthStore((s) => s.signIn);
  const signUp = useAuthStore((s) => s.signUp);
  const requestPasswordReset = useAuthStore((s) => s.requestPasswordReset);
  const updatePassword = useAuthStore((s) => s.updatePassword);
  const clearMessages = useAuthStore((s) => s.clearMessages);

  const recovering = useMemo(() => isRecoveryLink(), []);
  const [mode, setMode] = useState<Mode>(recovering ? 'newpass' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useSeo({
    title: 'BlackVant — Sign In',
    description:
      'Sign in to your BlackVant account to access live market data, AI analysis and radar alerts for gold, silver and crypto.',
    path: '/login',
    noindex: true,
  });

  // Selepas kata laluan berjaya ditukar, teruskan ke dashboard
  useEffect(() => {
    if (mode !== 'newpass' || infoCode !== 'password_updated' || status !== 'authenticated') return;
    const timer = setTimeout(() => window.location.replace('/app'), 1200);
    return () => clearTimeout(timer);
  }, [mode, infoCode, status]);

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    setMode(next);
    setPassword('');
    clearMessages();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;

    const trimmedEmail = email.trim();

    if (mode === 'login') {
      await signIn(trimmedEmail, password);
      return;
    }
    if (mode === 'signup') {
      await signUp(trimmedEmail, password);
      return;
    }
    if (mode === 'reset') {
      await requestPasswordReset(trimmedEmail);
      return;
    }
    await updatePassword(password);
  };

  const inputClass =
    'w-full bg-bg-base border border-white/10 rounded-lg pl-10 pr-3 py-3 text-sm text-text-primary ' +
    'placeholder:text-text-tertiary transition-colors focus:outline-none focus:border-accent-primary/60';

  const submitLabel =
    mode === 'login'
      ? t('auth.submitLogin')
      : mode === 'signup'
        ? t('auth.submitSignup')
        : mode === 'reset'
          ? t('auth.sendReset')
          : t('auth.savePassword');

  return (
    <div className="relative min-h-screen bg-base flex items-center justify-center px-4 py-10 overflow-hidden">
      {/* Cahaya emas halus di belakang kad */}
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-accent-primary/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative w-full max-w-md">
        {/* Toggle bahasa */}
        <div className="flex justify-end mb-3">
          <LanguageMenu />
        </div>

        <div className="rounded-2xl border border-white/10 bg-bg-panel/80 backdrop-blur p-6 sm:p-8">
          {/* Jenama */}
          <div className="flex flex-col items-center text-center gap-3 mb-6">
            <img
              src="/branding/logo-mark-160.webp"
              alt=""
              width={56}
              height={56}
              decoding="async"
              className="h-14 w-14 object-contain"
            />
            <div className="font-display text-2xl tracking-wider leading-none">
              <span className="text-silver-500">BLACK</span>
              <span className="text-gold-500">VANT</span>
            </div>
            <h1 className="text-sm font-normal text-text-secondary">
              {mode === 'reset'
                ? t('auth.resetTitle')
                : mode === 'newpass'
                  ? t('auth.newpassTitle')
                  : t('auth.tagline')}
            </h1>
          </div>

          {/* Tab Log Masuk / Daftar */}
          {(mode === 'login' || mode === 'signup') && (
            <div
              className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-bg-base border border-white/10 mb-5"
              role="tablist"
              aria-label={t('auth.login')}
            >
              {(['login', 'signup'] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={mode === item}
                  onClick={() => switchMode(item)}
                  className={`py-2 rounded-md text-sm font-medium transition-colors ${
                    mode === item
                      ? 'bg-accent-primary/10 border border-accent-primary/50 text-accent-primary'
                      : 'border border-transparent text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {t('auth.' + item)}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* E-mel — tidak perlu semasa tukar kata laluan */}
            {mode !== 'newpass' && (
              <label className="block" htmlFor="auth-email">
                <span className="text-[11px] uppercase tracking-wider text-text-secondary font-medium">
                  {t('auth.email')}
                </span>
                <div className="relative mt-1.5">
                  <Mail
                    size={16}
                    strokeWidth={1.5}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    inputMode="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('auth.emailPlaceholder')}
                    className={inputClass}
                  />
                </div>
              </label>
            )}

            {/* Kata laluan */}
            {mode !== 'reset' && (
              <label className="block" htmlFor="auth-password">
                <span className="text-[11px] uppercase tracking-wider text-text-secondary font-medium">
                  {mode === 'newpass' ? t('auth.newPassword') : t('auth.password')}
                </span>
                <div className="relative mt-1.5">
                  <Lock
                    size={16}
                    strokeWidth={1.5}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    minLength={mode === 'login' ? undefined : 6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('auth.passwordPlaceholder')}
                    className={`${inputClass} pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    title={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                    aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-text-tertiary hover:text-text-primary transition-colors"
                  >
                    {showPassword ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
                  </button>
                </div>
              </label>
            )}

            {/* Mesej ralat / makluman */}
            {errorCode && (
              <div
                role="alert"
                className="rounded-lg border border-accent-down/30 bg-accent-down/10 px-3 py-2.5 text-xs text-accent-down"
              >
                {t('auth.errors.' + errorCode)}
              </div>
            )}
            {infoCode && (
              <div
                role="status"
                className="rounded-lg border border-up/30 bg-up/10 px-3 py-2.5 text-xs text-up"
              >
                {t('auth.' + infoCode)}
              </div>
            )}

            {/* Hantar */}
            <button
              type="submit"
              disabled={pending}
              className="w-full flex items-center justify-center gap-2 bg-accent-primary text-bg-base font-semibold rounded-lg py-3 text-sm transition-opacity hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {pending && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
              {pending ? t('auth.working') : submitLabel}
            </button>

            {/* Lupa kata laluan */}
            {mode === 'login' && (
              <button
                type="button"
                onClick={() => switchMode('reset')}
                className="mx-auto block text-xs text-text-secondary hover:text-text-primary transition-colors"
              >
                {t('auth.forgot')}
              </button>
            )}

            {/* Kembali ke log masuk */}
            {mode === 'reset' && (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="mx-auto flex items-center gap-1.5 text-xs text-text-secondary hover:text-text-primary transition-colors"
              >
                <ArrowLeft size={13} aria-hidden="true" />
                {t('auth.backToLogin')}
              </button>
            )}
          </form>

          <p className="mt-5 text-center text-[11px] text-text-tertiary">
            {t('auth.protected')}
          </p>

          {/* Pautan undang-undang — diperlukan untuk produk berakaun */}
          <p className="mt-3 flex items-center justify-center gap-3 text-[11px] text-text-tertiary">
            <a href="/privacy" className="hover:text-text-primary transition-colors">
              {t('landing.footer.privacy')}
            </a>
            <span aria-hidden="true">·</span>
            <a href="/terms" className="hover:text-text-primary transition-colors">
              {t('landing.footer.terms')}
            </a>
          </p>
        </div>
      </div>
    </div>
  );
};
