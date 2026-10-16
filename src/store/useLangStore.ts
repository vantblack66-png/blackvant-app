import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { translations } from '../i18n/translations';

/** Tipe untuk bahasa yang didukung */
export type Language = 'id' | 'en';

/** Parameter interpolasi untuk terjemahan */
export type TranslationParams = Record<string, string | number>;

/** Interface untuk store bahasa */
interface LangState {
  language: Language;
  t: (key: string, params?: TranslationParams) => string;
  toggleLanguage: () => void;
  setLanguage: (lang: Language) => void;
}

/** Selesaikan key (dot notation) kepada string terjemahan, atau null */
const resolveKey = (lang: Language, keys: string[]): string | null => {
  let value: unknown = translations[lang];
  for (const k of keys) {
    if (typeof value === 'object' && value !== null && k in (value as Record<string, unknown>)) {
      value = (value as Record<string, unknown>)[k];
    } else {
      return null;
    }
  }
  return typeof value === 'string' ? value : null;
};

/** Gantikan {{nama}} dalam teks dengan nilai dari params */
const interpolate = (text: string, params?: TranslationParams): string => {
  if (!params) return text;
  return text.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
    const value = params[name];
    return value === undefined ? '' : String(value);
  });
};

/** Store untuk manajemen bahasa dengan persistensi di localStorage */
export const useLangStore = create<LangState>()(
  persist(
    (set, get) => ({
      language: 'id', // Bahasa default: Indonesia

      // Fungsi terjemahan dengan sokongan interpolasi param: t('radar.alert.rsi_overbought', { value: 74.2 })
      t: (key: string, params?: TranslationParams) => {
        const { language } = get();
        const keys = key.split('.');

        // Cuba bahasa aktif dahulu
        const primary = resolveKey(language, keys);
        if (primary !== null) return interpolate(primary, params);

        // Fallback ke bahasa lain
        const fallbackLang: Language = language === 'id' ? 'en' : 'id';
        const fallback = resolveKey(fallbackLang, keys);
        if (fallback !== null) return interpolate(fallback, params);

        // Tidak ditemukan — pulangkan key asal
        return key;
      },

      // Toggle antara Indonesia dan English
      toggleLanguage: () => set((state) => ({
        language: state.language === 'id' ? 'en' : 'id'
      })),

      // Set bahasa secara eksplisit
      setLanguage: (lang: Language) => set({ language: lang })
    }),
    {
      name: 'language-storage', // Key untuk localStorage
    }
  )
);
