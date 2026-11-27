import { describe, expect, it } from 'vitest';
import { CURRENCY_CODE, currencyDigits, normalizeCurrencyCode, sameCurrency } from './money.js';

describe('currency codes (backend ADR-065)', () => {
  it('trims and upper-cases a three-letter code', () => {
    expect(normalizeCurrencyCode(' vnd ')).toBe('VND');
    expect(normalizeCurrencyCode('Usd')).toBe('USD');
    expect(normalizeCurrencyCode('EUR')).toBe('EUR');
  });

  it('refuses what the backend refuses with invalidCurrencyCode', () => {
    for (const code of ['vn', 'vndd', 'v1d', 'v d', '', '   ', null, undefined, 'đồng']) expect(normalizeCurrencyCode(code)).toBeNull();
  });

  it('compares codes ignoring case, never matching a malformed one', () => {
    expect(sameCurrency('vnd', 'VND')).toBe(true);
    expect(sameCurrency('VND', 'USD')).toBe(false);
    expect(sameCurrency('', '')).toBe(false);
    expect(sameCurrency(null, null)).toBe(false);
  });

  it('keeps the canonical pattern and the Intl digits in step', () => {
    expect(CURRENCY_CODE.test('VND')).toBe(true);
    expect(CURRENCY_CODE.test('vnd')).toBe(false);
    expect(currencyDigits('vnd')).toBe(0);
    expect(currencyDigits('USD')).toBe(2);
  });
});
