/**
 * Service berita market.
 * Mengambil RSS mesra-CORS melalui proxy awam (allorigins.win, fallback corsproxy.io).
 * Sumber: Cointelegraph, CoinDesk, Bloomberg Markets.
 * Kalau SEMUA sumber gagal → throw, supaya UI boleh papar mesej + butang cuba lagi.
 */

import type { NewsItem, NewsResponse, AssetSymbol } from '../types/news';

/** Senarai sumber RSS */
const RSS_SOURCES: { source: NewsItem['source']; url: string; category: string }[] = [
  { source: 'cointelegraph', url: 'https://cointelegraph.com/rss', category: 'crypto' },
  { source: 'coindesk', url: 'https://www.coindesk.com/arc/outboundfeeds/rss/', category: 'crypto' },
  { source: 'bloomberg', url: 'https://feeds.bloomberg.com/markets/news', category: 'markets' },
];

/** Proxy CORS: allorigins /get → JSON { contents } */
const ALLORIGINS_GET = (u: string) => `https://api.allorigins.win/get?url=${encodeURIComponent(u)}`;

/** Had item berita */
const MAX_ITEMS = 30;

/** Timeout setiap permintaan (ms) */
const REQUEST_TIMEOUT_MS = 12000;

/** Berita dummy sebagai fallback terakhir kalau SEMUA sumber gagal */
const FALLBACK_NEWS: NewsItem[] = [
  {
    id: 'fallback-1',
    title: 'Market data unavailable — showing placeholder',
    summary: 'Live news could not be loaded (network/CORS). Use the retry button or check your connection.',
    url: '#',
    source: 'other',
    category: 'general',
    publishedAt: Math.floor(Date.now() / 1000),
  },
];

/** Fetch dengan timeout */
async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** Cuba setiap simbol yang mungkin daripada teks */
function extractSymbols(text: string): AssetSymbol[] {
  const map: Record<string, AssetSymbol> = {
    XAUUSD: 'XAUUSD', GOLD: 'XAUUSD',
    XAGUSD: 'XAGUSD', SILVER: 'XAGUSD',
    BTCUSD: 'BTCUSD', BITCOIN: 'BTCUSD', BTC: 'BTCUSD',
    ETHUSD: 'ETHUSD', ETHEREUM: 'ETHUSD', ETH: 'ETHUSD',
    SOLUSD: 'SOLUSD', SOLANA: 'SOLUSD', SOL: 'SOLUSD',
    BNBUSD: 'BNBUSD', BNB: 'BNBUSD',
    XRPUSD: 'XRPUSD', XRP: 'XRPUSD', RIPPLE: 'XRPUSD',
    ADAUSD: 'ADAUSD', CARDANO: 'ADAUSD', ADA: 'ADAUSD',
    DOGEUSD: 'DOGEUSD', DOGECOIN: 'DOGEUSD', DOGE: 'DOGEUSD',
    LINKUSD: 'LINKUSD', CHAINLINK: 'LINKUSD', LINK: 'LINKUSD',
  };

  const found = new Set<AssetSymbol>();
  const tokens = text.toUpperCase().match(/[A-Z]+/g) ?? [];
  for (const token of tokens) {
    const symbol = map[token];
    if (symbol) found.add(symbol);
  }
  return [...found];
}

/** Parse teks RSS/XML → NewsItem[] */
function parseRss(text: string, source: NewsItem['source'], category: string): NewsItem[] {
  const doc = new DOMParser().parseFromString(text, 'text/xml');
  const nodes = Array.from(doc.querySelectorAll('item'));
  const stripTags = (s: string) => s.replace(/<[^>]*>/g, '').trim();

  return nodes.map((node, index) => {
    const title = stripTags(node.querySelector('title')?.textContent ?? 'No title');
    const summary = stripTags(node.querySelector('description')?.textContent ?? '').slice(0, 220);
    const link = node.querySelector('link')?.textContent?.trim()
      ?? node.querySelector('guid')?.textContent?.trim()
      ?? '#';
    const pubRaw = node.querySelector('pubDate')?.textContent ?? '';
    const publishedAt = pubRaw ? Math.floor(new Date(pubRaw).getTime() / 1000) : Math.floor(Date.now() / 1000);

    return {
      id: `${source}-${index}-${publishedAt}`,
      title,
      summary,
      url: link,
      source,
      category,
      publishedAt: Number.isFinite(publishedAt) ? publishedAt : Math.floor(Date.now() / 1000),
      relatedSymbols: extractSymbols(`${title} ${summary}`),
    };
  });
}

/** Dapatkan teks RSS melalui proxy CORS (allorigins /get → JSON { contents }) */
async function fetchRssText(rssUrl: string): Promise<string> {
  const res = await fetchWithTimeout(ALLORIGINS_GET(rssUrl));
  if (!res.ok) throw new Error(`proxy HTTP ${res.status}`);
  const data = (await res.json()) as { contents?: string };
  const contents = data.contents ?? '';
  if (!contents.includes('<item') && !contents.includes('<rss')) {
    throw new Error('proxy: bukan RSS / kosong');
  }
  return contents;
}

/** Ambil satu sumber RSS */
async function fetchSource(
  source: NewsItem['source'],
  url: string,
  category: string,
): Promise<NewsItem[]> {
  try {
    const text = await fetchRssText(url);
    const items = parseRss(text, source, category);
    if (items.length > 0) {
      console.log(`[News] ${source}: ${items.length} item`);
      return items;
    }
    throw new Error('RSS kosong / tidak sah');
  } catch (err) {
    console.warn(`[News] gagal ${source}:`, err);
    return [];
  }
}

/** Gabungkan berita semua sumber. Throw kalau semuanya gagal. */
export async function fetchAllNews(): Promise<NewsResponse> {
  const results = await Promise.allSettled(
    RSS_SOURCES.map((s) => fetchSource(s.source, s.url, s.category)),
  );

  let items = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));

  if (items.length === 0) {
    console.error('[News] semua sumber gagal (CORS/network)');
    throw new Error('all-sources-failed');
  }

  items.sort((a, b) => b.publishedAt - a.publishedAt);
  items = items.slice(0, MAX_ITEMS);

  return {
    items,
    total: items.length,
    lastUpdated: Math.floor(Date.now() / 1000),
  };
}

/** Berita fallback (dipaparkan bila semua sumber gagal tetapi UI mahu sesuatu) */
export function getFallbackNews(): NewsItem[] {
  return FALLBACK_NEWS;
}

/** Filter berita berdasarkan simbol aset */
export function filterNewsBySymbol(newsItems: NewsItem[], symbol: AssetSymbol): NewsItem[] {
  return newsItems.filter((item) =>
    item.relatedSymbols?.includes(symbol) ||
    item.title.toUpperCase().includes(symbol) ||
    item.summary.toUpperCase().includes(symbol),
  );
}

/** Purata sentimen (jika ada) */
export function calculateAverageSentiment(newsItems: NewsItem[]): number | null {
  const withSenti = newsItems.filter((item) => item.sentiment !== undefined);
  if (withSenti.length === 0) return null;
  const sum = withSenti.reduce((acc, item) => acc + (item.sentiment ?? 0), 0);
  return sum / withSenti.length;
}
