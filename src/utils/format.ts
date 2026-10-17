/**
 * Utiliti format paparan — mata wang & kredit.
 *
 * Semua paparan mata wang dalam app MESTI melalui formatCurrency()
 * supaya simbol dan locale konsisten (tiada campuran $ / RM).
 */

export type CurrencyCode = 'MYR' | 'USD';

/** Locale rasmi bagi setiap mata wang */
const CURRENCY_LOCALE: Record<CurrencyCode, string> = {
  MYR: 'ms-MY',
  USD: 'en-US',
};

/**
 * Format jumlah sebagai mata wang.
 *
 *   formatCurrency(1234.5, 'MYR') → "RM 1,234.50"
 *   formatCurrency(1234.5, 'USD') → "$1,234.50"
 *
 * Nilai tidak sah (NaN/Infinity) dianggap 0.
 */
export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const value = Number.isFinite(amount) ? amount : 0;

  return new Intl.NumberFormat(CURRENCY_LOCALE[currency], {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/**
 * Format kredit (bukan mata wang) — nombor bulat dengan pemisah locale.
 *
 *   formatCredits(1500, 'en') → "1,500"
 *   formatCredits(1500, 'id') → "1.500"
 */
export function formatCredits(amount: number, language: 'id' | 'en'): string {
  const value = Number.isFinite(amount) ? amount : 0;
  return Math.round(value).toLocaleString(language === 'id' ? 'id-ID' : 'en-US');
}
