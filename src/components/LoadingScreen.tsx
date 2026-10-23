/**
 * Skrin pemuatan berjenama — naga BV di tengah, aura emas halus,
 * latar Deep Midnight Slate (#0B1120) supaya opening PWA terasa seperti app asli.
 */
export default function LoadingScreen() {
  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-bg-base"
      role="status"
      aria-live="polite"
      aria-label="Initializing BlackVant"
    >
      {/* Aura emas di belakang logo */}
      <div
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(circle, rgba(255,184,0,0.15) 0%, rgba(255,184,0,0.045) 38%, rgba(255,184,0,0) 70%)',
        }}
        className="pointer-events-none absolute left-1/2 top-1/2 h-[400px] w-[400px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl animate-pulse-soft motion-reduce:animate-none"
      />

      <div className="relative flex flex-col items-center">
        <img
          src="/branding/logo-mark-384.webp"
          alt="BlackVant"
          width={112}
          height={112}
          fetchPriority="high"
          decoding="async"
          className="h-[104px] w-[104px] object-contain drop-shadow-[0_0_28px_rgba(255,184,0,0.38)] animate-logo-breathe motion-reduce:animate-none sm:h-32 sm:w-32"
        />

        <div className="mt-9 flex flex-col items-center gap-2.5">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.34em] text-accent-primary sm:text-[11px]">
            Initializing Neural Engine...
          </p>
          <span aria-hidden="true" className="block h-px w-16 overflow-hidden">
            <span className="block h-px w-full animate-shimmer bg-gradient-to-r from-transparent via-accent-primary to-transparent motion-reduce:animate-none" />
          </span>
        </div>
      </div>

      <p className="absolute bottom-[calc(2rem_+_env(safe-area-inset-bottom))] font-mono text-[9px] tracking-[0.42em] text-white/25">
        BLACKVANT <span className="text-accent-primary/50">//</span> AI FINTECH
      </p>
    </div>
  );
}
