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
  /** Waktu kemas kini ISO 8601 untuk artikel. */
  modifiedTime?: string;
  /** Structured data JSON-LD (schema.org). */
  jsonLd?: Record<string, unknown>;
  /** Data Organization untuk JSON-LD `Organization` (halaman utama). */
  organization?: {
    name: string;
    url: string;
    logo?: string;
    email?: string;
    sameAs?: string[];
  };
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
  modifiedTime,
  jsonLd,
  organization,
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
      setMeta('meta[property="article:modified_time"]', 'content', modifiedTime ?? publishedTime);
    } else {
      document.head
        .querySelectorAll('meta[property="article:published_time"], meta[property="article:modified_time"]')
        .forEach((element) => element.remove());
    }

    // Bangun JSON-LD Organization kalau disediakan dan tiada jsonLd override.
    let finalJsonLd = jsonLd;
    if (!finalJsonLd && organization) {
      finalJsonLd = {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: organization.name,
        url: organization.url,
        logo: organization.logo ? {
          '@type': 'ImageObject',
          url: organization.logo,
        } : undefined,
        email: organization.email,
        sameAs: organization.sameAs,
        contactPoint: {
          '@type': 'ContactPoint',
          telephone: '',
          contactType: 'customer support',
          email: organization.email,
          availableLanguage: ['en', 'ms'],
        },
      };
      // Buang nilai undefined
      if (finalJsonLd) {
        const json = finalJsonLd as Record<string, unknown>;
        Object.keys(json).forEach((key) => {
          if (json[key] === undefined) {
            delete json[key];
          }
        });
      }
    }

    const existingJsonLd = document.getElementById('bv-jsonld') as HTMLScriptElement | null;
    if (finalJsonLd) {
      const script = existingJsonLd ?? document.createElement('script');
      script.id = 'bv-jsonld';
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(finalJsonLd);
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
  }, [title, description, path, noindex, type, image, publishedTime, modifiedTime, jsonLd, organization]);
}

/** Tajuk lalai untuk dashboard (kawasan app, tidak diindeks) */
export const APP_TITLE = `${SITE} — Dashboard`;
