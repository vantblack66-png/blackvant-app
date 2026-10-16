/**
 * Tipe data untuk sistem berita market
 * Integrasi dengan Bloomberg RSS dan Finnhub API
 */

import type { AssetSymbol } from './market';

// Re-export AssetSymbol untuk digunakan di file lain
export type { AssetSymbol };

/** Item berita dari berbagai sumber */
export interface NewsItem {
  id: string;                    // ID unik untuk setiap berita
  title: string;                 // Judul berita
  summary: string;               // Ringkasan/konten singkat
  url: string;                   // URL lengkap artikel
  source: "bloomberg" | "finnhub" | "cointelegraph" | "coindesk" | "other"; // Sumber berita
  category?: string;             // Kategori: markets, economy, crypto, dll
  publishedAt: number;           // Unix timestamp publikasi
  sentiment?: number;            // Skor sentimen dari -1 (negatif) hingga 1 (positif), dari Finnhub
  relatedSymbols?: AssetSymbol[]; // Simbol aset terkait dalam berita
}

/** Metadata respons dari API berita */
export interface NewsResponse {
  items: NewsItem[];
  total: number;
  lastUpdated: number;
}

/** Konfigurasi untuk fetch berita */
export interface NewsConfig {
  bloombergRSSUrl: string;
  finnhubApiKey: string;
  refreshInterval: number; // Dalam milidetik
  maxItems: number;
}