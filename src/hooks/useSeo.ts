/**
 * Kemas kini metadata dokumen ikut laluan.
 *
 * SPA tanpa SSR berkongsi satu index.html, jadi title/description/canonical
 * mesti ditukar di runtime. Ini penting untuk tab pelayar, sejarah, dan
 * crawler yang render JavaScript (Google, Bing).
 */

import { useEffect } from 'react';

const SITE = 'Blackvant';
const ORIGIN = 'https://blackvant.space';
const DEFAULT_IMAGE = `${ORIGIN}/og-image.png`;

export interface SeoOptions {
  /** Tajuk penuh, cth "Blackvant — Market Analysis Dashboard" */
  title: string;
  /** Penerangan 120–160 aksara */
  description: string;
  /** Laluan canonical, cth "/" atau "/login" */
  path?: string;
  /** Jangan indeks (404, halaman app di sebalik auth) */
  noindex?: boolean;
}

/** Set atau kemas kini <meta> dalam <head> */
function setMeta(selector: string, attr: 'content' | 'href', value: string): void {
  let el = document.head.querySelector<HTMLMetaElement | HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement(selector.startsWith('link') ? 'link' : 'meta');
    if (selector.startsWith('link')) {
      (el as HTMLLinkElement).rel = 'canonical';
    } else {
      // name="description" | property="og:title" | name="robots"
      const match = selector.match(/^(name|property)="([^"]+)"$/);
      if (match) el.setAttribute(match[1], match[2]);
    }
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}

export function useSeo({ title, description, path = '/', noindex = false }: SeoOptions): void {
  useEffect(() => {
    const url = `${ORIGIN}${path}`;

    document.title = title;
    setMeta('meta[name="description"]', 'content', description);
    setMeta('meta[property="og:title"]', 'content', title);
    setMeta('meta[property="og:description"]', 'content', description);
    setMeta('meta[property="og:url"]', 'content', url);
    setMeta('meta[property="og:image"]', 'content', DEFAULT_IMAGE);
    setMeta('meta[name="twitter:title"]', 'content', title);
    setMeta('meta[name="twitter:description"]', 'content', description);
    setMeta('meta[name="robots"]', 'content', noindex ? 'noindex, nofollow' : 'index, follow');
    if (noindex) {
      // Halaman noindex tidak patut menetapkan canonical ke URL itu sendiri
      document.head.querySelector('link[rel="canonical"]')?.remove();
    } else {
      setMeta('link[rel="canonical"]', 'href', url);
    }
  }, [title, description, path, noindex]);
}

/** Tajuk lalai untuk dashboard (kawasan app, tidak diindeks) */
export const APP_TITLE = `${SITE} — Dashboard`;
