/**
 * Penangkapan kod referral dari URL (?ref=CODE).
 *
 * Kod disimpan dalam localStorage sehingga pendaftaran berjaya, kemudian
 * dihantar sebagai metadata kepada Supabase Auth. Jika localStorage disekat
 * (private mode / iframe / kuota penuh), kod tetap disimpan dalam memori
 * untuk sesi semasa supaya pendaftaran tidak terputus.
 */

const STORAGE_KEY = 'blackvant_referral';
const MIN_LENGTH = 4;
const MAX_LENGTH = 16;

/** Fallback memori — elak kehilangan kod apabila localStorage tidak tersedia. */
let memoryReferral: string | null = null;

/** Bersihkan kod: huruf besar, hanya A-Z/0-9. Selamat untuk input null. */
export function normalizeReferralCode(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, MAX_LENGTH);
}

/** Baca `ref` daripada query biasa atau hash query (`#/route?ref=CODE`). */
function readReferralCode(): string {
  const searchCode = new URLSearchParams(window.location.search).get('ref');
  if (searchCode) return normalizeReferralCode(searchCode);

  const hash = window.location.hash;
  if (!hash) return '';

  const queryIndex = hash.indexOf('?');
  const hashQuery = queryIndex >= 0 ? hash.slice(queryIndex + 1) : hash.slice(1);
  return normalizeReferralCode(new URLSearchParams(hashQuery).get('ref'));
}

/**
 * Buang `ref` daripada address bar tanpa memuat semula halaman.
 * replaceState boleh gagal dalam privacy mode/iframe — tidak kritikal.
 */
function stripReferralFromUrl(): void {
  if (typeof window.history?.replaceState !== 'function') return;

  const url = new URL(window.location.href);
  url.searchParams.delete('ref');

  const hash = url.hash;
  if (hash) {
    const queryIndex = hash.indexOf('?');
    const rawQuery = queryIndex >= 0 ? hash.slice(queryIndex + 1) : hash.slice(1);
    const hashParams = new URLSearchParams(rawQuery);

    if (hashParams.has('ref')) {
      hashParams.delete('ref');
      const nextQuery = hashParams.toString();

      if (queryIndex >= 0) {
        const base = hash.slice(0, queryIndex);
        url.hash = nextQuery ? `${base}?${nextQuery}` : base;
      } else {
        url.hash = nextQuery ? `#${nextQuery}` : '';
      }
    }
  }

  window.history.replaceState({}, '', url.pathname + url.search + url.hash);
}

/**
 * Baca ?ref= dari URL, simpan, dan buang parameter dari address bar.
 * Fungsi ini tidak pernah melempar ralat — kegagalan storage/history tidak
 * boleh menghalang React daripada dirender.
 */
export function captureReferralFromUrl(): void {
  if (typeof window === 'undefined') return;

  let code = '';
  try {
    code = readReferralCode();
  } catch {
    return;
  }

  if (code.length < MIN_LENGTH) return;
  memoryReferral = code;

  try {
    window.localStorage.setItem(STORAGE_KEY, code);
  } catch {
    // localStorage disekat — memori fallback masih aktif.
  }

  try {
    stripReferralFromUrl();
  } catch {
    // history tidak tersedia — abaikan.
  }
}

/** Kod referral yang belum digunakan (jika ada) */
export function getStoredReferral(): string | null {
  if (memoryReferral) return memoryReferral;
  if (typeof window === 'undefined') return null;

  try {
    const code = window.localStorage.getItem(STORAGE_KEY);
    return code ? normalizeReferralCode(code) : null;
  } catch {
    return null;
  }
}

/** Buang kod selepas pendaftaran berjaya */
export function clearStoredReferral(): void {
  memoryReferral = null;
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // abaikan
  }
}

/** Bina pautan jemputan dari kod */
export function buildReferralLink(code: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://blackvant.space';
  return `${origin}/?ref=${encodeURIComponent(code)}`;
}
