import React, { useState } from 'react';
import type { FormEvent } from 'react';
import { Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useLangStore } from '../store/useLangStore';

type Mode = 'login' | 'signup';

/**
 * Skrin log masuk / daftar (protected route gate).
 * Semua teks melalui t() — dwibahasa ID/EN.
 */
export const AuthScreen: React.FC = () => {
  const { t, language, toggleLanguage } = useLangStore();
  const pending = useAuthStore((s) => s.pending);
  const errorCode = useAuthStore((s) => s.errorCode);
  const infoCode = useAuthStore((s) => s.infoCode);
  const signIn = useAuthStore((s) => s.signIn);
  const signUp = useAuthStore((s) => s.signUp);
  const clearMessages = useAuthStore((s) => s.clearMessages);

  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    setMode(next);
    clearMessages();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;

    const trimmedEmail = email.trim();
    if (mode === 'login') {
      await signIn(trimmedEmail, password);
    } else {
      await signUp(trimmedEmail, password);
    }
  };

  const inputClass =
    'w-full bg-bg-base border border-white/10 rounded-lg pl-10 pr-3 py-3 text-sm text-text-primary ' +
    'placeholder:text-text-tertiary transition-colors focus:outline-none focus:border-accent-primary/60';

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
          <button
            type="button"
            onClick={toggleLanguage}
            className="text-xs text-text-secondary hover:text-text-primary uppercase font-semibold tracking-wider transition-colors"
            aria-label={t('auth.language')}
          >
            {language}
          </button>
        </div>

        <div className="rounded-2xl border border-white/10 bg-bg-panel/80 backdrop-blur p-6 sm:p-8">
          {/* Jenama */}
          <div className="flex flex-col items-center text-center gap-3 mb-6">
            <img
              src="/branding/logo-icon.svg"
              alt="BlackVant"
              className="h-14 w-14 object-contain"
            />
            <div className="font-display text-2xl tracking-wider leading-none">
              <span className="text-silver-500">BLACK</span>
              <span className="text-gold-500">VANT</span>
            </div>
            <p className="text-sm text-text-secondary">{t('auth.tagline')}</p>
          </div>

          {/* Tab Log Masuk / Daftar */}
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

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* E-mel */}
            <label className="block">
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

            {/* Kata laluan */}
            <label className="block">
              <span className="text-[11px] uppercase tracking-wider text-text-secondary font-medium">
                {t('auth.password')}
              </span>
              <div className="relative mt-1.5">
                <Lock
                  size={16}
                  strokeWidth={1.5}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary"
                  aria-hidden="true"
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  minLength={mode === 'signup' ? 6 : undefined}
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
              {pending
                ? t('auth.working')
                : mode === 'login'
                  ? t('auth.submitLogin')
                  : t('auth.submitSignup')}
            </button>
          </form>

          <p className="mt-5 text-center text-[11px] text-text-tertiary">
            {t('auth.protected')}
          </p>
        </div>
      </div>
    </div>
  );
};
