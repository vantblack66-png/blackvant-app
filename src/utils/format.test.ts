import { describe, expect, it } from 'vitest';
import { formatCredits, formatCurrency } from './format';

/** Intl ms-MY guna non-breaking space (U+00A0) antara RM dan nombor */
const normalize = (value: string): string => value.replace(/\u00A0/g, ' ');

describe('formatCurrency', () => {
  it('formats MYR with the RM prefix (ms-MY)', () => {
    expect(normalize(formatCurrency(1234.5, 'MYR'))).toBe('RM 1,234.50');
  });

  it('formats USD with the $ prefix (en-US)', () => {
    expect(formatCurrency(1234.5, 'USD')).toBe('$1,234.50');
  });

  it('always shows two decimals', () => {
    expect(normalize(formatCurrency(0, 'MYR'))).toBe('RM 0.00');
    expect(formatCurrency(50, 'USD')).toBe('$50.00');
  });

  it('treats non-finite values as zero', () => {
    expect(normalize(formatCurrency(Number.NaN, 'MYR'))).toBe('RM 0.00');
    expect(formatCurrency(Number.POSITIVE_INFINITY, 'USD')).toBe('$0.00');
  });
});

describe('formatCredits', () => {
  it('rounds and groups by locale', () => {
    expect(formatCredits(1500.4, 'en')).toBe('1,500');
    expect(formatCredits(1500.4, 'id')).toBe('1.500');
  });

  it('handles non-finite values', () => {
    expect(formatCredits(Number.NaN, 'en')).toBe('0');
  });
});
