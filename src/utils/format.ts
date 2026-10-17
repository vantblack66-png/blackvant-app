/**
 * Utiliti format paparan — mata wang & kredit.
 *
 * BlackVant menggunakan **USD sahaja** untuk semua paparan mata wang.
 * Tiada MYR/RM di mana-mana bahagian app.
 */

/**
 * Format jumlah sebagai USD.
 *
 *   formatCurrency(1234.5) → "$1,234.50"
 *   formatCurrency(0)      → "$0.00"
 *
 * Nilai tidak sah (NaN/Infinity) dianggap 0.
 */
export function formatCurrency(amount: number): string {
  const value = Number.isFinite(amount) ? amount : 0;

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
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
export function formatCredits(
  amount: number,
  language: 'id' | 'en' | 'zh' | 'es',
): string {
  const value = Number.isFinite(amount) ? amount : 0;
  const locale = language === 'id' ? 'id-ID' : 'en-US';
  return Math.round(value).toLocaleString(locale);
}
