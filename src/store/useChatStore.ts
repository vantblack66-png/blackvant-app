/**
 * Store untuk Chatbot AI. Sejarah mesej dipersist dalam localStorage.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ChatMessage } from '../types/chat';

/** Had maksimum mesej disimpan */
const MAX_MESSAGES = 100;

interface ChatState {
  // State
  messages: ChatMessage[];
  isStreaming: boolean;
  error: string | null;

  // Actions
  addMessage: (message: ChatMessage) => void;
  appendToMessage: (id: string, token: string) => void;
  updateMessage: (id: string, updates: Partial<ChatMessage>) => void;
  removeMessages: (ids: string[]) => void;
  setStreaming: (value: boolean) => void;
  setError: (message: string | null) => void;
  clearMessages: () => void;
}

export const useChatStore = create<ChatState>()(
  persist(
    (set) => ({
      // Initial state
      messages: [],
      isStreaming: false,
      error: null,

      addMessage: (message) => set((state) => ({
        messages: [...state.messages, message].slice(-MAX_MESSAGES),
      })),

      // Tambah token semasa streaming
      appendToMessage: (id, token) => set((state) => ({
        messages: state.messages.map((m) =>
          m.id === id ? { ...m, content: m.content + token } : m,
        ),
      })),

      updateMessage: (id, updates) => set((state) => ({
        messages: state.messages.map((m) => (m.id === id ? { ...m, ...updates } : m)),
      })),

      removeMessages: (ids) => set((state) => ({
        messages: state.messages.filter((m) => !ids.includes(m.id)),
      })),

      setStreaming: (value) => set({ isStreaming: value }),

      setError: (message) => set({ error: message }),

      clearMessages: () => set({ messages: [], error: null }),
    }),
    {
      name: 'chat-storage',
      // Persist hanya mesej (elak status streaming tersimpan)
      partialize: (state) => ({
        messages: state.messages.map((m) => ({ ...m, streaming: false })),
      }),
    },
  ),
);
