import { describe, expect, it } from 'vitest';
import { formatCredits, formatCurrency, priceFractionDigits } from './format';

describe('priceFractionDigits', () => {
  it('memberi 5 digit untuk Forex major (bukan JPY)', () => {
    expect(priceFractionDigits('EURUSD')).toBe(5);
    expect(priceFractionDigits('GBPUSD')).toBe(5);
    expect(priceFractionDigits('USDCAD')).toBe(5);
  });

  it('memberi 3 digit untuk pasangan JPY', () => {
    expect(priceFractionDigits('USDJPY')).toBe(3);
    expect(priceFractionDigits('GBPJPY')).toBe(3);
  });

  it('kekal 2 digit untuk kripto dan logam', () => {
    expect(priceFractionDigits('BTCUSD')).toBe(2);
    expect(priceFractionDigits('XAUUSD')).toBe(2);
  });
});

describe('formatCurrency (USD sahaja)', () => {
  it('formats USD with the $ prefix (en-US)', () => {
    expect(formatCurrency(1234.5)).toBe('$1,234.50');
  });

  it('always shows two decimals', () => {
    expect(formatCurrency(0)).toBe('$0.00');
    expect(formatCurrency(50)).toBe('$50.00');
  });

  it('treats non-finite values as zero', () => {
    expect(formatCurrency(Number.NaN)).toBe('$0.00');
    expect(formatCurrency(Number.POSITIVE_INFINITY)).toBe('$0.00');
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
