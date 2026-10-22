import { describe, expect, it } from 'vitest';
import { MAX_VISIBLE_TOASTS, buildToastItems, prependToastItems } from './toastBatch';
import type { Alert } from '../types/radar';

function alert(id: string): Alert {
  return {
    id,
    type: 'breakout',
    symbol: 'BTCUSD',
    timeframe: '1h',
    priority: 'high',
    price: 50000,
    context: { value: 50000 },
    createdAt: 1_700_000_000,
    acknowledged: false,
    discussedInChat: false,
  };
}

describe('toastBatch', () => {
  it('memaparkan 1–3 alert sebagai toast individu', () => {
    const items = buildToastItems([alert('a'), alert('b'), alert('c')]);
    expect(items).toHaveLength(3);
    expect(items.every((item) => item.kind === 'alert')).toBe(true);
  });

  it('menggabungkan lebih 3 alert menjadi satu toast ringkasan', () => {
    const items = buildToastItems([alert('a'), alert('b'), alert('c'), alert('d'), alert('e')]);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: 'summary', count: 5 });
  });

  it('mengekalkan maksimum 3 toast dan membuang yang paling lama', () => {
    const first = buildToastItems([alert('a'), alert('b'), alert('c')]);
    const next = buildToastItems([alert('d')]);
    const merged = prependToastItems(first, next);

    expect(merged).toHaveLength(MAX_VISIBLE_TOASTS);
    expect(merged.map((item) => item.id)).toEqual(['alert-d', 'alert-a', 'alert-b']);
  });

  it('tidak mengubah senarai apabila tiada toast baharu', () => {
    const current = buildToastItems([alert('a')]);
    expect(prependToastItems(current, [])).toBe(current);
  });
});
