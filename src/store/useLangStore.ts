import { create } from 'zustand';
import { translations } from '../i18n/translations';

/**
 * English-only launch.
 *
 * Kekalkan union ini supaya komponen sedia ada yang membandingkan `language`
 * (contoh: locale format tarikh) masih type-safe. Nilai runtime sentiasa 'en'
 * dan tidak boleh ditukar dari UI.
 */
export type Language = 'id' | 'en' | 'zh' | 'es';

/** Bahasa aktif yang dikunci untuk fasa pelancaran ini. */
const ACTIVE_LANGUAGE: Language = 'en';

/** Parameter interpolasi untuk terjemahan */
export type TranslationParams = Record<string, string | number>;

/** Interface untuk store bahasa */
interface LangState {
  language: Language;
  t: (key: string, params?: TranslationParams) => string;
}

/** Selesaikan key (dot notation) kepada string terjemahan, atau null */
const resolveKey = (keys: string[]): string | null => {
  let value: unknown = translations.en;
  for (const k of keys) {
    if (typeof value === 'object' && value !== null && k in (value as Record<string, unknown>)) {
      value = (value as Record<string, unknown>)[k];
    } else {
      return null;
    }
  }
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
};

/** Gantikan {{nama}} dalam teks dengan nilai dari params */
const interpolate = (text: string, params?: TranslationParams): string => {
  if (!params) return text;
  return text.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
    const value = params[name];
    return value === undefined ? '' : String(value);
  });
};

/**
 * Store bahasa tanpa persist dan tanpa auto-detect.
 * `t()` hanya membaca terjemahan English — tiada fallback ke Indonesia.
 */
export const useLangStore = create<LangState>()(() => ({
  language: ACTIVE_LANGUAGE,
  t: (key: string, params?: TranslationParams) => {
    const value = resolveKey(key.split('.'));
    if (value !== null) return interpolate(value, params);

    // Kunci tiada — pulangkan key supaya mudah dikesan semasa QA.
    return key;
  },
}));
