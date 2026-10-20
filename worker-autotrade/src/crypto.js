import { AppError } from './errors.js';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function bytesToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export function base64ToBytes(value) {
  const binary = atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

export function keyVersion(env) {
  const version = Number.parseInt(env?.AUTOTRADE_KEY_VERSION ?? '1', 10);
  if (!Number.isInteger(version) || version < 1 || version > 999) {
    throw new AppError('server_misconfigured', 500, 'Versi kunci enkripsi tidak sah.');
  }
  return version;
}

function keyMaterial(env, version) {
  const current = keyVersion(env);
  let material = null;

  if (version === current) {
    material = env?.AUTOTRADE_ENCRYPTION_KEY ?? '';
  } else if (version === current - 1) {
    material = env?.AUTOTRADE_ENCRYPTION_KEY_PREVIOUS ?? '';
  }

  if (!material) {
    throw new AppError('encryption_key_missing', 500, 'Kunci enkripsi tidak tersedia.');
  }

  let bytes;
  try {
    bytes = base64ToBytes(String(material).trim());
  } catch {
    throw new AppError('server_misconfigured', 500, 'Kunci enkripsi bukan base64 yang sah.');
  }

  if (bytes.length !== 32) {
    throw new AppError('server_misconfigured', 500, 'Kunci enkripsi mesti 32 bait (AES-256).');
  }
  return bytes;
}

async function importAesKey(env, version) {
  const bytes = keyMaterial(env, version);
  return crypto.subtle.importKey('raw', bytes, { name: 'AES-GCM' }, false, [
    'encrypt',
    'decrypt',
  ]);
}

export function aadFor(userId, version) {
  return encoder.encode(`binance-key:${userId}:${version}`);
}

/**
 * Sulitkan payload JSON dengan AES-256-GCM.
 * Output: ciphertext (base64, termasuk GCM tag) + iv (base64, 12 bait).
 */
export async function encryptJson(payload, env, userId) {
  const version = keyVersion(env);
  const key = await importAesKey(env, version);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = encoder.encode(JSON.stringify(payload));

  const cipher = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData: aadFor(userId, version),
      tagLength: 128,
    },
    key,
    plaintext,
  );

  return {
    ciphertext: bytesToBase64(new Uint8Array(cipher)),
    iv: bytesToBase64(iv),
    keyVersion: version,
  };
}

/**
 * Nyahsulit ciphertext. AAD terikat kepada userId + versi kunci, jadi
 * ciphertext yang disalin ke baris pengguna lain akan gagal.
 */
export async function decryptJson(record, env, userId) {
  const version = Number(record?.keyVersion ?? record?.key_version ?? 1);
  if (!Number.isInteger(version) || version < 1) {
    throw new AppError('encrypted_key_invalid', 500, 'Rekod kunci tidak sah.');
  }
  if (!record?.ciphertext || !record?.iv) {
    throw new AppError('api_key_missing', 409, 'Tiada API Key Binance disimpan.');
  }

  let cipherBytes;
  let ivBytes;
  try {
    cipherBytes = base64ToBytes(record.ciphertext);
    ivBytes = base64ToBytes(record.iv);
  } catch {
    throw new AppError('encrypted_key_invalid', 500, 'Rekod kunci tidak sah.');
  }

  if (ivBytes.length !== 12 || cipherBytes.length < 16) {
    throw new AppError('encrypted_key_invalid', 500, 'Rekod kunci tidak sah.');
  }

  const key = await importAesKey(env, version);

  let plain;
  try {
    plain = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: ivBytes,
        additionalData: aadFor(userId, version),
        tagLength: 128,
      },
      key,
      cipherBytes,
    );
  } catch {
    throw new AppError('encrypted_key_invalid', 500, 'Kunci tidak dapat dinyahsulit.');
  }

  let payload;
  try {
    payload = JSON.parse(decoder.decode(plain));
  } catch {
    throw new AppError('encrypted_key_invalid', 500, 'Kandungan kunci tidak sah.');
  }

  if (
    !payload ||
    typeof payload.apiKey !== 'string' ||
    payload.apiKey.length < 8 ||
    typeof payload.secret !== 'string' ||
    payload.secret.length < 8
  ) {
    throw new AppError('encrypted_key_invalid', 500, 'Kandungan kunci tidak sah.');
  }

  return { apiKey: payload.apiKey, secret: payload.secret };
}

export async function sha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(String(value)));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hmacSha256Hex(secret, message) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(String(secret)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(String(message)));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Fingerprint awam: 32 hex pertama SHA-256(apiKey). Tidak boleh dipulihkan. */
export async function apiKeyFingerprint(apiKey) {
  return (await sha256Hex(apiKey)).slice(0, 32);
}
