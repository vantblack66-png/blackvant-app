import { useLangStore } from '../store/useLangStore';

/** Skrin pemuatan berjenama — logo mark + glow gold */
export default function LoadingScreen() {
  const { t } = useLangStore();

  return (
    <div className="fixed inset-0 bg-bg-base flex flex-col items-center justify-center gap-6 z-50">
      <div className="relative">
        {/* Glow gold di belakang logo */}
        <div className="absolute inset-0 rounded-full bg-accent-primary/20 blur-3xl animate-pulse-soft motion-reduce:animate-none" />

        {/* Logo mark */}
        <img
          src="/branding/logo-mark-160.webp"
          alt="BlackVant"
          className="relative h-20 w-20 object-contain animate-pulse-soft motion-reduce:animate-none"
        />
      </div>

      <div className="text-sm text-text-secondary font-medium tracking-wide">
        {t('common.loading')}
      </div>
    </div>
  );
}
