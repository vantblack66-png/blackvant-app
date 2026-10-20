/**
 * Penangkapan kod referral dari URL (?ref=CODE).
 *
 * Kod disimpan dalam localStorage sehingga pendaftaran berjaya,
 * kemudian dihantar sebagai metadata kepada Supabase Auth.
 */

const STORAGE_KEY = 'blackvant_referral';
const MIN_LENGTH = 4;
const MAX_LENGTH = 16;

/** Bersihkan kod: huruf besar, hanya A-Z/0-9 */
function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, MAX_LENGTH);
}

/**
 * Baca ?ref= dari URL, simpan, dan buang parameter dari address bar.
 * Selamat dipanggil walaupun localStorage disekat.
 */
export function captureReferralFromUrl(): void {
  if (typeof window === 'undefined') return;

  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('ref');
    if (!raw) return;

    const code = normalizeCode(raw);
    if (code.length < MIN_LENGTH) return;

    localStorage.setItem(STORAGE_KEY, code);

    // Buang ?ref dari URL supaya pautan kelihatan bersih.
    // replaceState boleh gagal dalam privacy mode/iframe — tidak kritikal.
    if (typeof window.history?.replaceState === 'function') {
      const url = new URL(window.location.href);
      url.searchParams.delete('ref');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  } catch {
    // localStorage/history tidak tersedia — abaikan
  }
}

/** Kod referral yang belum digunakan (jika ada) */
export function getStoredReferral(): string | null {
  try {
    const code = localStorage.getItem(STORAGE_KEY);
    return code ? normalizeCode(code) : null;
  } catch {
    return null;
  }
}

/** Buang kod selepas pendaftaran berjaya */
export function clearStoredReferral(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // abaikan
  }
}

/** Bina pautan jemputan dari kod */
export function buildReferralLink(code: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://blackvant.space';
  return `${origin}/?ref=${encodeURIComponent(code)}`;
}
