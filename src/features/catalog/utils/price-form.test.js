import { describe, expect, it } from 'vitest';
import { checkPrices, compareDecimal, newPriceRow, priceFieldFor, priceSignature, toPriceRows } from './price-form.js';

const row = (currencyCode, amount, minQuantity = '', maxQuantity = '') => ({ ...newPriceRow(currencyCode), amount, minQuantity, maxQuantity });
const STORE = new Map([['VND', 0], ['USD', 2]]);

describe('variant price form (TASK-008)', () => {
  it('reads saved prices at the currency precision, without floating point', () => {
    const rows = toPriceRows([
      { id: 'pr1', currencyCode: 'USD', amount: 12.5, minQuantity: null, maxQuantity: null },
      { id: 'pr2', currencyCode: 'VND', amount: 120000, minQuantity: 10, maxQuantity: null },
      { id: 'pr3', currencyCode: 'VND', amount: '99999999999999999999', minQuantity: null, maxQuantity: 9 },
    ], STORE);
    expect(rows.map(({ currencyCode, amount, minQuantity, maxQuantity }) => [currencyCode, amount, minQuantity, maxQuantity])).toEqual([
      ['USD', '12.50', '', ''],
      ['VND', '120000', '10', ''],
      ['VND', '99999999999999999999', '', '9'],
    ]);
  });

  it('sends amounts and bounds as exact decimal strings, upper-casing the currency', () => {
    const { errors, body } = checkPrices([row('usd', '12,5'), row('VND', '120000', '1', '9.5'), row('VND', '100000', '10')], STORE);
    expect(errors).toEqual({});
    expect(body).toEqual({
      prices: [
        { currencyCode: 'USD', amount: '12.50' },
        { currencyCode: 'VND', amount: '120000', minQuantity: '1', maxQuantity: '9.5' },
        { currencyCode: 'VND', amount: '100000', minQuantity: '10' },
      ],
    });
    expect(checkPrices([], STORE)).toEqual({ errors: {}, body: { prices: [] } }); // clears every price
    expect(checkPrices([row('VND', '0')], STORE).body).toEqual({ prices: [{ currencyCode: 'VND', amount: '0' }] }); // free is allowed
  });

  it('sends the canonical upper-case code and refuses what pricing refuses (backend ADR-065, TASK-025)', () => {
    expect(checkPrices([row(' vnd ', '1')], STORE).body).toEqual({ prices: [{ currencyCode: 'VND', amount: '1' }] });
    const { errors, body } = checkPrices([row('vn', '1'), row('vndd', '1'), row('v1d', '1')], STORE);
    expect(body).toBeNull();
    expect(errors).toEqual({
      'prices.0.currencyCode': 'Enter a three-letter currency code, such as VND.',
      'prices.1.currencyCode': 'Enter a three-letter currency code, such as VND.',
      'prices.2.currencyCode': 'Enter a three-letter currency code, such as VND.',
    });
    // The same tier in "vnd" and "VND" is one currency, so the ranges overlap.
    expect(Object.keys(checkPrices([row('vnd', '1'), row('VND', '2')], STORE).errors)).toEqual(['prices.1.minQuantity']);
  });

  it('applies the backend precision and sign rules', () => {
    const { errors, body } = checkPrices([row('VND', '1.5'), row('USD', '1.005'), row('USD', '-1'), row('', ''), row('EURO', '1')], STORE);
    expect(body).toBeNull();
    expect(errors).toEqual({
      'prices.0.amount': 'VND amounts have no decimal places.',
      'prices.1.amount': 'USD amounts have at most 2 decimal places.',
      'prices.2.amount': 'Enter an amount of 0 or more.',
      'prices.3.currencyCode': 'Choose a currency.',
      'prices.3.amount': 'Enter an amount.',
      'prices.4.currencyCode': 'Enter a three-letter currency code, such as VND.',
    });
    // A currency the store does not list falls back to the ISO precision (the backend's registry decides).
    expect(checkPrices([row('KWD', '1.005')]).errors).toEqual({});
  });

  it('checks bounds: non-negative, minimum not above maximum, no overlapping ranges in one currency', () => {
    expect(checkPrices([row('VND', '1', '-1'), row('VND', '1', 'x')], STORE).errors).toEqual({
      'prices.0.minQuantity': 'Enter a quantity of 0 or more.',
      'prices.1.minQuantity': 'Enter a quantity, such as 10 or 2.5.',
    });
    expect(checkPrices([row('VND', '1', '10', '9.99')], STORE).errors).toEqual({ 'prices.0.minQuantity': 'The minimum cannot be above the maximum.' });
    // Bounds are inclusive and an empty bound is open: 1–10 and 10+ overlap at 10; an open price overlaps everything.
    expect(checkPrices([row('VND', '1', '1', '10'), row('VND', '2', '10')], STORE).errors).toEqual({
      'prices.1.minQuantity': 'Overlaps the quantities of price 1 in VND. Set minimum and maximum quantities that do not overlap.',
    });
    expect(Object.keys(checkPrices([row('VND', '1'), row('VND', '2', '5')], STORE).errors)).toEqual(['prices.1.minQuantity']);
    expect(checkPrices([row('VND', '1', '1', '9.5'), row('VND', '2', '9.51'), row('USD', '1')], STORE).errors).toEqual({});
  });

  it('compares decimals exactly and maps backend paths to rows', () => {
    expect(compareDecimal('10', '9.99')).toBe(1);
    expect(compareDecimal('2.50', '2.5')).toBe(0);
    expect(compareDecimal('12345678901234567890.1', '12345678901234567890.2')).toBe(-1);
    expect(priceFieldFor('prices[2].amount')).toBe('prices.2.amount');
    expect(priceFieldFor('prices[1]')).toBe('prices.1.minQuantity');
    expect(priceFieldFor('prices')).toBe('prices');
  });

  it('a draft is unchanged when only spacing or case differs', () => {
    const saved = toPriceRows([{ id: 'pr1', currencyCode: 'VND', amount: 120000, minQuantity: null, maxQuantity: null }], STORE);
    expect(priceSignature([{ ...saved[0], currencyCode: 'vnd', amount: ' 120000 ' }])).toBe(priceSignature(saved));
    expect(priceSignature([{ ...saved[0], amount: '120001' }])).not.toBe(priceSignature(saved));
  });
});
