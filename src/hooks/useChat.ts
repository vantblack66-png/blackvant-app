/**
 * Hook Chatbot AI — hantar mesej, terima jawapan streaming dari DeepSeek.
 */

import { useCallback, useRef, useState } from 'react';
import { useChatStore } from '../store/useChatStore';
import { ChatRequestError, streamChatCompletion } from '../services/chatService';
import type { ChatMessage } from '../types/chat';

export type CreditError = 'insufficient_credits' | 'error' | null;

export interface UseChatResult {
  messages: ChatMessage[];
  isStreaming: boolean;
  error: string | null;
  creditError: CreditError;
  sendMessage: (text: string) => Promise<void>;
  stop: () => void;
  clearMessages: () => void;
  clearCreditError: () => void;
}

export function useChat(): UseChatResult {
  const messages = useChatStore((s) => s.messages);
  const isStreaming = useChatStore((s) => s.isStreaming);
  const error = useChatStore((s) => s.error);
  const clearMessages = useChatStore((s) => s.clearMessages);

  const abortRef = useRef<AbortController | null>(null);
  const [creditError, setCreditError] = useState<CreditError>(null);

  const clearCreditError = useCallback(() => setCreditError(null), []);

  const sendMessage = useCallback(async (text: string) => {
    const content = text.trim();
    if (!content) return;
    if (useChatStore.getState().isStreaming) return;

    // Kredit dipotong di Worker (server-side) — frontend tidak lagi memanggil RPC
    setCreditError(null);

    const { addMessage, appendToMessage, updateMessage, removeMessages, setStreaming, setError } =
      useChatStore.getState();

    const nowSeconds = Math.floor(Date.now() / 1000);
    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
      createdAt: nowSeconds,
    };
    const assistantId = crypto.randomUUID();
    const assistantMessage: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      createdAt: nowSeconds,
      streaming: true,
    };

    addMessage(userMessage);
    addMessage(assistantMessage);
    setStreaming(true);
    setError(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const history = useChatStore
        .getState()
        .messages.filter((m) => m.id !== assistantId);

      console.log(`[Chat] Menghantar mesej (${history.length} dalam konteks)`);

      await streamChatCompletion({
        messages: history,
        onToken: (token) => appendToMessage(assistantId, token),
        signal: controller.signal,
      });

      updateMessage(assistantId, { streaming: false });
      console.log('[Chat] Jawapan selesai');
    } catch (err) {
      if (err instanceof ChatRequestError && err.code === 'insufficient_credits') {
        // Buang mesej optimistik — tiada kredit, AI tidak dipanggil
        removeMessages([userMessage.id, assistantId]);
        setCreditError('insufficient_credits');
        return;
      }

      if (err instanceof ChatRequestError && err.code === 'unauthorized') {
        removeMessages([userMessage.id, assistantId]);
        setError('unauthorized');
        return;
      }

      const msg = err instanceof Error ? err.message : 'Ralat tidak diketahui';

      if (controller.signal.aborted) {
        updateMessage(assistantId, { streaming: false });
        console.log('[Chat] Dihentikan oleh pengguna');
      } else {
        updateMessage(assistantId, { streaming: false, error: true, content: msg });
        setError(msg);
        console.error('[Chat] Ralat:', err);
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    useChatStore.getState().setStreaming(false);
  }, []);

  return { messages, isStreaming, error, creditError, sendMessage, stop, clearMessages, clearCreditError };
}
