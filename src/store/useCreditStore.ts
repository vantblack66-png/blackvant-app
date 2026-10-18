/**
 * Store kredit Core Node — satu sumber kebenaran untuk baki & potongan chat.
 *
 * Semua potongan melalui RPC `deduct_ai_credit()` (atomik, server-side).
 */

import { create } from 'zustand';
import { supabase } from '../lib/supabase';

interface CreditState {
  coreNode: number | null;
  loading: boolean;
  setCoreNode: (value: number) => void;
  refresh: () => Promise<void>;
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
}));
