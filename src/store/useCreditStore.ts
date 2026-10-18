/**
 * Store kredit Core Node — satu sumber kebenaran untuk baki & potongan chat.
 *
 * Semua potongan melalui RPC `deduct_ai_credit()` (atomik, server-side).
 */

import { create } from 'zustand';
import { supabase } from '../lib/supabase';

export type SpendResult = 'ok' | 'insufficient_credits' | 'error';

interface CreditState {
  coreNode: number | null;
  loading: boolean;
  setCoreNode: (value: number) => void;
  refresh: () => Promise<void>;
  spend: () => Promise<SpendResult>;
}

function toNumber(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

export const useCreditStore = create<CreditState>()((set) => ({
  coreNode: null,
  loading: false,

  setCoreNode: (value) => set({ coreNode: value }),

  refresh: async () => {
    const client = supabase;
    if (!client) return;

    set({ loading: true });
    try {
      const { data } = await client.from('treasury').select('core_node').maybeSingle();
      if (data) {
        set({ coreNode: toNumber((data as { core_node?: number }).core_node) });
      }
    } finally {
      set({ loading: false });
    }
  },

  spend: async () => {
    if (!supabase) return 'error';

    const { data, error } = await supabase.rpc('deduct_ai_credit');

    if (error) {
      const text = `${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();
      return text.includes('insufficient_credits') ? 'insufficient_credits' : 'error';
    }

    // RPC memulangkan baki baharu
    set({ coreNode: toNumber(data) });
    return 'ok';
  },
}));
