/**
 * Tipe data untuk Chatbot AI (DeepSeek).
 */

/** Peranan pengirim mesej dalam sembang */
export type ChatRole = 'system' | 'user' | 'assistant';

/** Satu mesej dalam sejarah sembang */
export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: number;   // Unix timestamp (saat)
  error?: boolean;     // true jika mesej gagal/ralat
  streaming?: boolean; // true semasa jawapan sedang mengalir
}
