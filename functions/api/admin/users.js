/**
 * GET /api/admin/users?email=<email>
 *
 * Cari satu pengguna mengikut e-mel (padanan tepat, tidak sensitif huruf besar)
 * dan pulangkan profil + baki treasury.
 *
 * Akses: Bearer <Supabase access token> milik pengguna dengan profiles.role='admin'.
 */

import {
  authenticate,
  callRpc,
  json,
  preflight,
  requireAdmin,
  rpcErrorResponse,
  toAdminUser,
} from './_shared.js';

export async function onRequest(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';

  if (request.method === 'OPTIONS') return preflight(origin);

  if (request.method !== 'GET') {
    return json(
      { error: 'method_not_allowed', message: 'Guna GET untuk endpoint ini.' },
      405,
      origin,
      { Allow: 'GET, OPTIONS' },
    );
  }

  try {
    const auth = await authenticate(request, env, origin);
    if (auth.response) return auth.response;

    const admin = await requireAdmin(auth, origin);
    if (admin.response) return admin.response;

    const email = (new URL(request.url).searchParams.get('email') || '').trim();
    if (!email) {
      return json({ error: 'missing_email', message: 'Parameter email diperlukan.' }, 400, origin);
    }
    if (email.length > 320) {
      return json({ error: 'invalid_email', message: 'E-mel terlalu panjang.' }, 422, origin);
    }

    const result = await callRpc(auth.config, auth.token, 'admin_search_user', { p_email: email });
    if (!result.ok) return rpcErrorResponse(result, origin);

    const row = Array.isArray(result.data) ? result.data[0] : result.data;
    if (!row) {
      return json(
        { error: 'user_not_found', message: 'Tiada akaun yang sepadan dengan e-mel tersebut.' },
        404,
        origin,
      );
    }

    return json({ user: toAdminUser(row) }, 200, origin);
  } catch (err) {
    console.error('admin_users_unhandled', { name: err?.name ?? 'Error' });
    return json({ error: 'internal_error', message: 'Ralat pelayan. Cuba lagi.' }, 500, origin);
  }
}
