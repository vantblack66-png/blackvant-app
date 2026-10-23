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
  /** Jenis Open Graph — artikel editorial menggunakan `article`. */
  type?: 'website' | 'article';
  /** Imej sosial (URL mutlak). Lalai: og-image.png */
  image?: string;
  /** Waktu terbit ISO 8601 untuk artikel. */
  publishedTime?: string;
  /** Structured data JSON-LD (schema.org). */
  jsonLd?: Record<string, unknown>;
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

export function useSeo({
  title,
  description,
  path = '/',
  noindex = false,
  type = 'website',
  image = DEFAULT_IMAGE,
  publishedTime,
  jsonLd,
}: SeoOptions): void {
  useEffect(() => {
    const url = `${ORIGIN}${path}`;

    document.title = title;
    setMeta('meta[name="description"]', 'content', description);
    setMeta('meta[property="og:type"]', 'content', type);
    setMeta('meta[property="og:title"]', 'content', title);
    setMeta('meta[property="og:description"]', 'content', description);
    setMeta('meta[property="og:url"]', 'content', url);
    setMeta('meta[property="og:image"]', 'content', image);
    setMeta('meta[name="twitter:title"]', 'content', title);
    setMeta('meta[name="twitter:description"]', 'content', description);
    setMeta('meta[name="twitter:image"]', 'content', image);
    setMeta('meta[name="robots"]', 'content', noindex ? 'noindex, nofollow' : 'index, follow');

    if (type === 'article' && publishedTime) {
      setMeta('meta[property="article:published_time"]', 'content', publishedTime);
      setMeta('meta[property="article:modified_time"]', 'content', publishedTime);
    } else {
      document.head
        .querySelectorAll('meta[property="article:published_time"], meta[property="article:modified_time"]')
        .forEach((element) => element.remove());
    }

    const existingJsonLd = document.getElementById('bv-jsonld') as HTMLScriptElement | null;
    if (jsonLd) {
      const script = existingJsonLd ?? document.createElement('script');
      script.id = 'bv-jsonld';
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(jsonLd);
      if (!existingJsonLd) document.head.appendChild(script);
    } else {
      existingJsonLd?.remove();
    }

    if (noindex) {
      // Halaman noindex tidak patut menetapkan canonical ke URL itu sendiri
      document.head.querySelector('link[rel="canonical"]')?.remove();
    } else {
      setMeta('link[rel="canonical"]', 'href', url);
    }

    return () => {
      // Elakkan JSON-LD lama terlekat apabila navigasi SPA ke halaman lain.
      document.getElementById('bv-jsonld')?.remove();
    };
  }, [title, description, path, noindex, type, image, publishedTime, jsonLd]);
}

/** Tajuk lalai untuk dashboard (kawasan app, tidak diindeks) */
export const APP_TITLE = `${SITE} — Dashboard`;
