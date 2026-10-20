/**
 * Cloudflare Pages Function — middleware untuk status HTTP yang betul.
 *
 * Masalah asal: `_redirects` SPA fallback menghantar SEMUA laluan ke index.html
 * dengan status 200, jadi:
 *   - URL yang tidak wujud (cth /page-yang-tak-wujud) dipulangkan 200 → "soft 404"
 *   - /robots.txt & /sitemap.xml yang tiada dipulangkan HTML
 *
 * Penyelesaian: senaraikan laluan app yang sah. Laluan yang tidak dikenali
 * dipulangkan index.html (supaya SPA boleh render NotFoundScreen) TETAPI dengan
 * status 404 dan X-Robots-Tag: noindex.
 */

const APP_ROUTES = new Set(['/', '/about', '/login', '/app', '/admin', '/treasury', '/alpha-vault', '/privacy', '/terms']);

/** Laluan dengan sambungan fail dianggap aset statik (biar Pages yang uruskan). */
const FILE_EXTENSION = /\.(?:avif|css|gif|ico|jpe?g|js|json|map|mjs|png|svg|txt|webmanifest|webp|woff2?|xml)$/i;

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';

  // Lencongan Mesra: URL dashboard lama → /app
  if (path === '/dashboard') {
    return Response.redirect(url.origin + '/app', 301);
  }

  // API admin ialah Pages Functions sebenar — jangan tangkap dengan SPA 404.
  if (path === '/api' || path.startsWith('/api/')) {
    return context.next();
  }

  if (APP_ROUTES.has(path) || FILE_EXTENSION.test(path)) {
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
