/**
 * Service Chatbot AI (DeepSeek).
 * Panggilan dibuat melalui Worker (JWT + potong kredit) supaya API key
 * kekal di sisi server dan tidak terdedah ke browser.
 */

import { useMarketStore, ALL_ASSETS } from '../store/useMarketStore';
import { useRadarStore } from '../store/useRadarStore';
import { useNewsStore } from '../store/useNewsStore';
import { useLangStore } from '../store/useLangStore';
import { useCreditStore } from '../store/useCreditStore';
import { supabase } from '../lib/supabase';
import { buildMetrics } from '../utils/indicators';
import { deriveSignal } from '../utils/signals';
import type { ChatMessage, ChatRole } from '../types/chat';

/** URL Worker produksi (proxy DeepSeek + credit enforcement) */
const WORKER_URL = 'https://blackvant-groq.blackvant.workers.dev/chat/completions';

/**
 * Endpoint chat — sentiasa melalui Worker (JWT + potong kredit).
 * Boleh diganti dengan VITE_CHAT_API_URL (.env).
 */
const API_PATH: string =
  (import.meta.env.VITE_CHAT_API_URL as string | undefined) || WORKER_URL;

/** Ralat chat yang boleh dikenal pasti oleh UI */
export class ChatRequestError extends Error {
  code: 'insufficient_credits' | 'unauthorized' | 'http';
  status: number;

  constructor(code: ChatRequestError['code'], message: string, status: number) {
    super(message);
    this.name = 'ChatRequestError';
    this.code = code;
    this.status = status;
  }
}

/** Model lalai DeepSeek (boleh ganti melalui VITE_DEEPSEEK_MODEL dalam .env) */
const DEFAULT_MODEL = 'deepseek-chat';

/** Model yang digunakan — dari .env kalau ada, jika tidak guna lalai */
const MODEL: string =
  (import.meta.env.VITE_DEEPSEEK_MODEL as string | undefined) || DEFAULT_MODEL;

/** Bentuk mesej yang dihantar ke API DeepSeek */
interface ApiMessage {
  role: ChatRole;
  content: string;
}

/** Bentuk satu chunk SSE dari DeepSeek (format OpenAI) */
interface ChatChunk {
  choices?: { delta?: { content?: string } }[];
}

/** Format nombor untuk konteks (elak terlalu panjang) */
const fmt = (n: number, dp = 2): string => (Number.isFinite(n) ? n.toFixed(dp) : 'n/a');

/**
 * Prompt sistem — tetapkan identiti, peranan, dan bahasa jawapan ikut UI.
 *
 * Identiti mesti kekal bebas: BlackVant tidak diwakili oleh mana-mana entiti,
 * brand, pengawal selia atau yurisdiksi pihak ketiga.
 */
export function buildSystemPrompt(): string {
  const lang = useLangStore.getState().language;
  const langName = lang === 'id' ? 'Bahasa Indonesia' : 'English';

  return [
    'You are "BlackVant Assistant", an independent AI assistant owned and operated by BlackVant,',
    'embedded in the BlackVant trading dashboard.',
    'You have no affiliation with, and do not act on behalf of, any other company, brand,',
    'regulator, or jurisdiction. If asked, describe BlackVant only as an independent',
    'market-intelligence platform; never name or imply a third-party entity.',
    'You help the user understand the market overview, technical indicators,',
    'Radar AI alerts, and recent news for XAUUSD, XAGUSD, BTCUSD and ETHUSD.',
    'Be concise, practical, and clearly separate facts (from the data) from interpretation.',
    'Never give financial advice guarantees; note uncertainty where relevant.',
    `Always reply in ${langName}.`,
  ].join(' ');
}

/** Bina ringkasan konteks pasar dari store (harga, metrik, alert, berita) */
export function buildMarketContext(): string {
  const { activeSymbol, timeframe, candles } = useMarketStore.getState();
  const { alerts } = useRadarStore.getState();
  const { newsItems } = useNewsStore.getState();

  const lines: string[] = [];

  // Aset aktif — metrik & sinyal dikira LIVE dari candle
  const activeCandles = candles[activeSymbol] ?? [];
  const last = activeCandles[activeCandles.length - 1];

  lines.push('=== MARKET CONTEXT ===');
  lines.push(`Active asset: ${activeSymbol} (timeframe ${timeframe})`);
  if (last) lines.push(`Latest close: ${fmt(last.close)}`);

  if (activeCandles.length > 0) {
    const m = buildMetrics(activeCandles);
    lines.push(
      `Indicators ${activeSymbol}: RSI=${fmt(m.rsi, 1)}, MACD=${fmt(m.macd, 4)}, ` +
      `MACD signal=${fmt(m.macdSignal, 4)}, MA20=${fmt(m.ma20)}, MA50=${fmt(m.ma50)}, volume=${fmt(m.volume, 0)}`,
    );

    const sig = deriveSignal(activeCandles);
    lines.push(
      `AI signal ${activeSymbol}: ${sig.direction} (confidence ${(sig.confidence * 100).toFixed(0)}%, score ${sig.score}, sentiment ${sig.sentiment})`,
    );
  }

  // Harga ringkas semua aset
  lines.push('--- Other assets (latest close) ---');
  ALL_ASSETS.forEach((symbol) => {
    const arr = candles[symbol] ?? [];
    const c = arr[arr.length - 1];
    if (c) lines.push(`${symbol}: ${fmt(c.close)}`);
  });

  // Alert Radar terkini (5 teratas)
  lines.push('--- Recent Radar alerts ---');
  if (alerts.length === 0) {
    lines.push('(none)');
  } else {
    alerts.slice(0, 5).forEach((a) => {
      lines.push(
        `[${a.priority}] ${a.symbol} ${a.timeframe} ${a.type} | context: ${JSON.stringify(a.context)}`,
      );
    });
  }

  // Berita terkini (3 teratas)
  lines.push('--- Recent news ---');
  if (newsItems.length === 0) {
    lines.push('(none)');
  } else {
    newsItems.slice(0, 3).forEach((n) => {
      const senti = n.sentiment !== undefined ? ` (sentiment ${fmt(n.sentiment, 2)})` : '';
      lines.push(`- ${n.title}${senti}`);
    });
  }

  return lines.join('\n');
}

export interface StreamChatOptions {
  messages: ChatMessage[];
  onToken: (token: string) => void;
  signal?: AbortSignal;
}

/**
 * Hantar perbualan ke DeepSeek dengan streaming.
 * Setiap token yang diterima dipanggil menerusi onToken.
 */
export async function streamChatCompletion({
  messages,
  onToken,
  signal,
}: StreamChatOptions): Promise<void> {
  const language = useLangStore.getState().language;

  const apiMessages: ApiMessage[] = [
    { role: 'system', content: buildSystemPrompt() },
    { role: 'system', content: buildMarketContext() },
    ...messages
      .filter((msg) => !msg.error && msg.content.trim().length > 0)
      .map((msg) => ({ role: msg.role, content: msg.content })),
  ];

  console.log(`[Chat] Hantar ke DeepSeek (${MODEL}, ${apiMessages.length} mesej, lang=${language})`);

  // JWT Supabase — Worker akan sahkan & potong 1 kredit
  const session = (await supabase?.auth.getSession())?.data.session;
  const token = session?.access_token;
  if (!token) {
    throw new ChatRequestError('unauthorized', 'No active session', 401);
  }

  const res = await fetch(API_PATH, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      model: MODEL,
      stream: true,
      temperature: 0.7,
      max_tokens: 800,
      messages: apiMessages,
    }),
    signal,
  });

  // Baki kredit baharu dari Worker (jika ada)
  const balanceHeader = res.headers.get('x-credit-balance');
  if (balanceHeader !== null) {
    const balance = Number(balanceHeader);
    if (Number.isFinite(balance)) useCreditStore.getState().setCoreNode(balance);
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');

    if (res.status === 402) {
      throw new ChatRequestError('insufficient_credits', 'insufficient_credits', 402);
    }
    if (res.status === 401) {
      throw new ChatRequestError('unauthorized', 'unauthorized', 401);
    }
    throw new ChatRequestError('http', `DeepSeek HTTP ${res.status}: ${text.slice(0, 200)}`, res.status);
  }
  if (!res.body) {
    throw new Error('DeepSeek: response has no body (stream)');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? ''; // simpan baris separa

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;

      const data = trimmed.slice(5).trim();
      if (data === '[DONE]') return;

      try {
        const chunk = JSON.parse(data) as ChatChunk;
        const token = chunk.choices?.[0]?.delta?.content;
        if (token) onToken(token);
      } catch {
        // Abaikan baris yang tidak lengkap/JSON tak sah
      }
    }
  }
}
