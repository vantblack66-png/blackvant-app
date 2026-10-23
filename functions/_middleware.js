/**
 * Cloudflare Pages Function — middleware untuk status HTTP yang betul.
 *
 * Masalah asal: `_redirects` SPA fallback (`/* /index.html 200`) menghantar
 * SEMUA laluan yang tiada ke index.html dengan status 200, jadi:
 *   - URL yang tidak wujud dipulangkan 200 → "soft 404"
 *   - /robots.txt & /sitemap.xml yang tiada dipulangkan HTML
 *   - chunk lama selepas deploy (/assets/index-OLD.js) menerima HTML 200
 *     dengan Cache-Control immutable → ralat "stale chunk"
 *
 * Cloudflare Pages TIDAK menyokong status 404 dalam `_redirects`; menambah
 * peraturan 404 menyebabkan seluruh fail diabaikan. Oleh itu middleware ini
 * memeriksa content-type respons: jika laluan aset/API yang diminta menerima
 * HTML 200 (tanda ia telah di-rewrite oleh SPA fallback), kita tukar kepada
 * 404 sebenar dan jangan cache.
 */

const APP_ROUTES = new Set(['/', '/platform', '/about', '/affiliate', '/blog', '/login', '/app', '/admin', '/treasury', '/alpha-vault', '/privacy', '/terms']);

/** Laluan dengan sambungan fail dianggap aset statik (biar Pages yang uruskan). */
const FILE_EXTENSION = /\.(?:avif|css|gif|html?|ico|jpe?g|js|json|map|md|mjs|png|svg|txt|webmanifest|webp|woff2?|xml)$/i;
const HTML_PATH = /\.html?$/i;
const HTML_TYPE = /text\/html/i;

function isSpaRewrite(response) {
  return response.status === 200 && HTML_TYPE.test(response.headers.get('Content-Type') || '');
}

function assetNotFound() {
  return new Response('Not found', {
    status: 404,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function apiNotFound() {
  return new Response(
    JSON.stringify({ error: 'not_found', message: 'Endpoint API tidak wujud.' }),
    {
      status: 404,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    },
  );
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';

  // Lencongan Mesra: URL dashboard lama → /app (kekalkan query parameter)
  if (path === '/dashboard') {
    return Response.redirect(url.origin + '/app' + url.search, 301);
  }

  // API admin ialah Pages Functions sebenar — jangan tangkap dengan SPA 404.
  if (path === '/api' || path.startsWith('/api/')) {
    const response = await context.next();
    // Laluan API yang tiada jatuh ke SPA fallback sebagai HTML 200, atau 405
    // tanpa header Allow (POST pada laluan yang tidak wujud).
    if (isSpaRewrite(response)) return apiNotFound();
    if (response.status === 405 && !response.headers.get('Allow')) return apiNotFound();
    return response;
  }

  // Aset statik: benarkan JS/CSS/imej sebenar melalui. Jika fail tiada,
  // SPA fallback memulangkan HTML 200 — tukar kepada 404 supaya browser
  // tidak menyimpan HTML di bawah URL chunk dan merosakkan app.
  if (FILE_EXTENSION.test(path)) {
    const response = await context.next();
    if (!HTML_PATH.test(path) && isSpaRewrite(response)) {
      return assetNotFound();
    }
    return response;
  }

  if (APP_ROUTES.has(path)) {
    return context.next();
  }

  // Artikel blog (`/blog/:slug`) ialah laluan SPA, bukan aset.
  // Fail markdown (`/blog/*.md`) sudah dikendalikan melalui FILE_EXTENSION di atas.
  if (path.startsWith('/blog/')) {
    return context.next();
  }

  // Laluan tidak dikenali → SPA 404 dengan status sebenar 404
  const shell = await context.env.ASSETS.fetch(new URL('/index.html', url));
  return new Response(await shell.text(), {
    status: 404,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
    },
  });
}
