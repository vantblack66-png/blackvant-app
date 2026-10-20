/**
 * Ralat aplikasi dengan kod stabil + mesej awam.
 * Kod dalaman TIDAK boleh mengandungi kunci/secret. Hanya kod pendek.
 */
export class AppError extends Error {
  constructor(code, status = 400, publicMessage = 'Permintaan tidak sah.') {
    super(code);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    this.publicMessage = publicMessage;
  }
}

export function isAppError(err) {
  return err instanceof AppError;
}

export function toAppError(err) {
  if (isAppError(err)) return err;
  return new AppError('internal_error', 500, 'Ralat pelayan. Cuba lagi.');
}

/**
 * Kod selamat untuk disimpan dalam DB/log. Buang apa-apa yang bukan
 * alfanumerik/_:.- dan hadkan kepada 64 aksara.
 */
export function safeErrorCode(err) {
  const raw = isAppError(err) ? err.code : 'internal_error';
  const code = String(raw).replace(/[^a-zA-Z0-9_:.-]/g, '').slice(0, 64);
  return code || 'internal_error';
}
