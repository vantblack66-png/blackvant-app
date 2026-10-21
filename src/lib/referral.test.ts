import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  captureReferralFromUrl,
  clearStoredReferral,
  getStoredReferral,
  normalizeReferralCode,
} from './referral';

interface FakeWindowOptions {
  throwOnSet?: boolean;
  throwOnGet?: boolean;
  throwOnReplace?: boolean;
}

function makeWindow(initialUrl: string, options: FakeWindowOptions = {}) {
  const location = new URL(initialUrl);
  const values = new Map<string, string>();
  const replaceState = vi.fn((...args: unknown[]) => {
    if (options.throwOnReplace) throw new Error('history blocked');
    const next = args[2];
    if (typeof next === 'string') location.href = new URL(next, location.origin).href;
  });

  const fakeWindow = {
    location,
    history: { replaceState },
    localStorage: {
      getItem: (key: string) => {
        if (options.throwOnGet) throw new Error('storage blocked');
        return values.get(key) ?? null;
      },
      setItem: (key: string, value: string) => {
        if (options.throwOnSet) throw new Error('storage blocked');
        values.set(key, value);
      },
      removeItem: (key: string) => {
        if (options.throwOnSet) throw new Error('storage blocked');
        values.delete(key);
      },
    },
  };

  return { fakeWindow, values, replaceState };
}

describe('referral capture', () => {
  beforeEach(() => {
    clearStoredReferral();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('normalizes referral codes and rejects unsafe characters', () => {
    expect(normalizeReferralCode('  ab-c_123!  ')).toBe('ABC123');
    expect(normalizeReferralCode('abcdefghijklmnopqrstuvwxyz')).toBe('ABCDEFGHIJKLMNOP');
    expect(normalizeReferralCode(null)).toBe('');
  });

  it('captures ?ref=, stores it, and removes it from the address bar', () => {
    const { fakeWindow, replaceState } = makeWindow(
      'https://blackvant.space/?ref=ab-c_123!&utm_source=share',
    );
    vi.stubGlobal('window', fakeWindow);

    expect(() => captureReferralFromUrl()).not.toThrow();
    expect(getStoredReferral()).toBe('ABC123');

    const nextUrl = replaceState.mock.calls.at(-1)?.[2];
    expect(nextUrl).toBe('/?utm_source=share');
  });

  it('captures referral codes inside hash queries', () => {
    const { fakeWindow, replaceState } = makeWindow(
      'https://blackvant.space/#/login?ref=HASH42&utm_source=x',
    );
    vi.stubGlobal('window', fakeWindow);

    captureReferralFromUrl();

    expect(getStoredReferral()).toBe('HASH42');
    expect(replaceState.mock.calls.at(-1)?.[2]).toBe('/#/login?utm_source=x');
  });

  it('ignores too-short or malformed codes without throwing', () => {
    const { fakeWindow, replaceState } = makeWindow('https://blackvant.space/?ref=a!!');
    vi.stubGlobal('window', fakeWindow);

    expect(() => captureReferralFromUrl()).not.toThrow();
    expect(getStoredReferral()).toBeNull();
    expect(replaceState).not.toHaveBeenCalled();
  });

  it('keeps the code in memory when localStorage is blocked', () => {
    const { fakeWindow } = makeWindow('https://blackvant.space/?ref=blocked1', {
      throwOnSet: true,
      throwOnGet: true,
    });
    vi.stubGlobal('window', fakeWindow);

    expect(() => captureReferralFromUrl()).not.toThrow();
    expect(getStoredReferral()).toBe('BLOCKED1');
  });

  it('does not crash when history.replaceState is unavailable', () => {
    const { fakeWindow } = makeWindow('https://blackvant.space/?ref=safe1234', {
      throwOnReplace: true,
    });
    vi.stubGlobal('window', fakeWindow);

    expect(() => captureReferralFromUrl()).not.toThrow();
    expect(getStoredReferral()).toBe('SAFE1234');
  });

  it('clears memory and storage after a successful signup', () => {
    const { fakeWindow, values } = makeWindow('https://blackvant.space/?ref=clear99');
    vi.stubGlobal('window', fakeWindow);

    captureReferralFromUrl();
    expect(values.get('blackvant_referral')).toBe('CLEAR99');

    clearStoredReferral();
    expect(getStoredReferral()).toBeNull();
    expect(values.has('blackvant_referral')).toBe(false);
  });
});
