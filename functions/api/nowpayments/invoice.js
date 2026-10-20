/**
 * POST /api/nowpayments/invoice
 *
 * Same-origin proxy to the Cloudflare Worker that holds the NOWPayments API
 * key. The Worker remains the only place that talks to NOWPayments; this
 * route simply forwards the Supabase JWT and JSON body.
 */

import { corsHeaders, json, preflight } from '../dodo/_shared.js';

const DEFAULT_WORKER = 'https://blackvant-payments.blackvant.workers.dev/api/nowpayments/invoice';

export async function onRequestOptions({ request }) {
  return preflight(request.headers.get('Origin') || '');
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('Origin') || '';
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) {
    return json({ error: 'unauthorized' }, 401, origin);
  }

  let body;
  try {
    body = await request.text();
  } catch {
    return json({ error: 'invalid_body' }, 400, origin);
  }

  const workerUrl = String(env?.PAYMENTS_WORKER_URL || DEFAULT_WORKER);
  let upstream;
  try {
    upstream = await fetch(workerUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: auth,
      },
      body,
    });
  } catch {
    return json({ error: 'payments_unavailable' }, 502, origin);
  }

  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders(origin),
    },
  });
}
