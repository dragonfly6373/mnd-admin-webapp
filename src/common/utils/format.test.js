import { describe, expect, it } from 'vitest';
import { formatDate, formatMoney, formatQuantity } from './format.js';

// Intl puts a no-break space (U+00A0) before the currency symbol.
const nbsp = (s) => s.replaceAll(String.fromCharCode(0xa0), ' ');

describe('formatMoney', () => {
  it('formats VND with 0 digits and USD with 2 in the vi-VN locale', () => {
    expect(nbsp(formatMoney(1200000, 'VND'))).toBe('1.200.000 ₫');
    expect(nbsp(formatMoney('12.5', 'USD'))).toBe('12,50 US$');
  });

  it('honours the currency decimal_digits and another locale', () => {
    expect(formatMoney(12.5, 'USD', { locale: 'en-US', digits: 0 })).toBe('$13');
  });

  it('shows a dash for missing or invalid values instead of NaN', () => {
    for (const value of [null, undefined, '', 'abc', Number.NaN]) expect(formatMoney(value, 'VND')).toBe('—');
    expect(formatMoney(1, '')).toBe('—');
  });
});

describe('formatQuantity and formatDate', () => {
  it('group digits per locale', () => {
    expect(formatQuantity(12345)).toBe('12.345');
    expect(formatQuantity('x')).toBe('—');
  });

  it('format dates per locale and reject invalid input', () => {
    expect(formatDate('2026-11-17T10:15:00Z')).toBe('17 Nov 2026'); // English UI by default
    expect(formatDate('2026-11-17T10:15:00Z', { locale: 'vi-VN' })).toBe('17 thg 11, 2026');
    expect(formatDate('not a date')).toBe('—');
    expect(formatDate(null)).toBe('—');
  });
});
