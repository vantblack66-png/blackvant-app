import { useLangStore } from '../store/useLangStore';
import { useSeo } from '../hooks/useSeo';

/** Skrin 404 berjenama (SPA tanpa router) */
export default function NotFoundScreen() {
  const { t } = useLangStore();

  useSeo({
    title: 'BlackVant — Page not found',
    description: 'The page you are looking for does not exist or has been moved.',
    path: typeof window === 'undefined' ? '/' : window.location.pathname,
    noindex: true,
  });

  return (
    <div className="fixed inset-0 bg-bg-base flex flex-col items-center justify-center gap-5 px-6 z-50">
      <div className="relative">
        <div className="absolute inset-0 rounded-full bg-accent-primary/20 blur-3xl" />
        <img
          src="/branding/logo-mark-160.webp"
          alt=""
          className="relative h-20 w-20 object-contain"
        />
      </div>

      <div className="font-mono text-5xl font-bold text-accent-primary leading-none">
        {t('notFound.code')}
      </div>

      <h1 className="text-lg font-semibold text-text-primary text-center">
        {t('notFound.title')}
      </h1>

      <p className="text-sm text-text-secondary text-center max-w-md">
        {t('notFound.message')}
      </p>

      <a
        href="/"
        className="mt-2 px-5 py-2.5 rounded-md bg-accent-primary text-bg-base text-sm font-semibold hover:bg-accent-hover transition-colors"
      >
        {t('notFound.cta')}
      </a>
    </div>
  );
}
