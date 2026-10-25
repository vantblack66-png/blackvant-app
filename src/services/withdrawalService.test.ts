import { describe, expect, it } from 'vitest';
import {
  decodePayout,
  isValidBankDetails,
  isValidCryptoAddress,
} from './withdrawalService';

describe('withdrawal payout helpers', () => {
  it('accepts common USDT/USDC wallet formats', () => {
    expect(isValidCryptoAddress('0x71C7656EC7ab88b098defB751B7401B5f6d8976F')).toBe(true);
    expect(isValidCryptoAddress('TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE')).toBe(true);
    expect(isValidCryptoAddress('9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM')).toBe(true);
    expect(isValidCryptoAddress('not-a-wallet')).toBe(false);
    expect(isValidCryptoAddress('')).toBe(false);
  });

  it('validates bank details', () => {
    expect(
      isValidBankDetails({
        bankName: 'Maybank',
        accountName: 'Elena Park',
        accountNumber: '512345678901',
      }),
    ).toBe(true);
    expect(
      isValidBankDetails({ bankName: 'M', accountName: 'Elena Park', accountNumber: '123' }),
    ).toBe(false);
  });

  it('decodes tagged crypto and bank payout values', () => {
    expect(decodePayout('USDC:0x71C7656EC7ab88b098defB751B7401B5f6d8976F')).toEqual({
      method: 'USDC',
      address: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
    });

    expect(decodePayout('BANK:Maybank:Elena-Park:512345678901')).toEqual({
      method: 'BANK',
      bankDetails: {
        bankName: 'Maybank',
        accountName: 'Elena Park',
        accountNumber: '512345678901',
      },
    });
  });

  it('falls back to USDT for legacy raw addresses', () => {
    expect(decodePayout('TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE')).toEqual({
      method: 'USDT',
      address: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE',
    });
  });
});
