import React, { useEffect, useRef, useState } from 'react';
import { Check, Globe } from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import type { Language } from '../store/useLangStore';

const LANGUAGES: ReadonlyArray<{ code: Language; label: string; short: string }> = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'id', label: 'Indonesia', short: 'ID' },
  { code: 'zh', label: '简体中文', short: '中文' },
  { code: 'es', label: 'Español', short: 'ES' },
];

/**
 * Dropdown bahasa (4 pilihan) — menggantikan toggle ID/EN.
 * Menggunakan ikon Globe + kod bahasa; menu memaparkan nama penuh.
 */
export const LanguageMenu: React.FC = () => {
  const { t, language, setLanguage } = useLangStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const current = LANGUAGES.find((item) => item.code === language) ?? LANGUAGES[0];

  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('auth.language')}
        className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs text-text-secondary transition-colors hover:bg-white/5 hover:text-text-primary"
      >
        <Globe size={14} strokeWidth={1.5} />
        <span className="font-semibold tracking-wider">{current.short}</span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-44 rounded-lg border border-white/10 bg-bg-panel p-1"
        >
          {LANGUAGES.map((item) => (
            <button
              key={item.code}
              type="button"
              role="menuitem"
              onClick={() => {
                setLanguage(item.code);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-xs transition-colors ${
                item.code === language
                  ? 'bg-accent-primary/10 text-accent-primary'
                  : 'text-text-secondary hover:bg-white/5 hover:text-text-primary'
              }`}
            >
              <span>{item.label}</span>
              {item.code === language && <Check size={13} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default LanguageMenu;
