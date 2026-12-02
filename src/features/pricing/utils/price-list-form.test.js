import { describe, expect, it } from 'vitest';
import { checkHeader, checkPrices, headerSignature, toHeader, toPriceRows } from './price-list-form.js';
import { fromLocalInput, splitValues, toLocalInput, windowError } from './pricing-form.js';

const VND = new Map([['VND', 0], ['USD', 2]]);

describe('pricing form helpers', () => {
  it('splits values by line or comma, trimmed and unique', () => {
    expect(splitValues('a, b\n b ,\n\nc')).toEqual(['a', 'b', 'c']);
  });
  it('round-trips a local datetime through an ISO instant', () => {
    const iso = fromLocalInput('2026-12-05T08:30');
    expect(iso).toMatch(/Z$/);
    expect(toLocalInput(iso)).toBe('2026-12-05T08:30');
    expect(fromLocalInput('')).toBeNull();
  });
  it('requires the end to be after the start', () => {
    expect(windowError('2026-12-05T08:30', '2026-12-05T08:30')).toMatch(/after the start/);
    expect(windowError('2026-12-05T08:30', '2026-12-06T08:30')).toBeNull();
    expect(windowError('', '2026-12-06T08:30')).toBeNull();
  });
});

describe('checkHeader', () => {
  const valid = { ...toHeader(null), title: ' Spring sale ', description: '  ' };
  it('builds the body: trimmed title, blank description null, rules with split values', () => {
    const { body, errors } = checkHeader({ ...valid, rules: [{ key: 'r', attribute: 'customer_group_id', values: 'g1\ng2' }] });
    expect(errors).toEqual({});
    expect(body).toEqual({ title: 'Spring sale', description: null, type: 'sale', status: 'draft', startsAt: null, endsAt: null, rules: [{ attribute: 'customer_group_id', values: ['g1', 'g2'] }] });
  });
  it('reports a missing title, bad and duplicate attributes, and empty values at their fields', () => {
    const { body, errors } = checkHeader({ ...valid, title: '', rules: [{ key: 'a', attribute: 'Bad Attr', values: '' }, { key: 'b', attribute: 'x', values: 'v' }, { key: 'c', attribute: 'x', values: 'v' }] });
    expect(body).toBeNull();
    expect(Object.keys(errors).sort()).toEqual(['rules.0.attribute', 'rules.0.values', 'rules.2.attribute', 'title']);
  });
  it('detects an unchanged header', () => {
    const saved = { title: 'T', description: null, type: 'sale', status: 'active', startsAt: null, endsAt: null, rules: [{ attribute: 'a', values: ['1'] }] };
    expect(headerSignature(toHeader(saved))).toBe(headerSignature({ ...toHeader(saved), title: ' T ' }));
  });
});

describe('checkPrices', () => {
  const row = (extra) => ({ key: Math.random(), priceSetId: 'ps1', currencyCode: 'vnd', amount: '1000', minQuantity: '', maxQuantity: '', ...extra });
  it('sends exact strings with an upper-case currency and omits empty bounds', () => {
    const { body } = checkPrices([row({ minQuantity: '10' }), row({ currencyCode: 'USD', amount: '4,5' })], VND);
    expect(body).toEqual({ prices: [{ priceSetId: 'ps1', currencyCode: 'VND', amount: '1000', minQuantity: '10' }, { priceSetId: 'ps1', currencyCode: 'USD', amount: '4.50' }] });
  });
  it('checks precision, price set and ordering', () => {
    const { errors } = checkPrices([row({ amount: '10.5' }), row({ priceSetId: '', minQuantity: '5', maxQuantity: '2' })], VND);
    expect(errors['prices.0.amount']).toMatch(/no decimal places/);
    expect(errors['prices.1.priceSetId']).toBeTruthy();
    expect(errors['prices.1.minQuantity']).toMatch(/cannot be above/);
  });
  it('rejects overlapping ranges for one price set and currency only', () => {
    const a = row({ maxQuantity: '9' });
    expect(checkPrices([a, row({ minQuantity: '5' })], VND).errors['prices.1.minQuantity']).toMatch(/Overlaps/);
    expect(checkPrices([a, row({ minQuantity: '10' })], VND).body).not.toBeNull();
    expect(checkPrices([a, row({ minQuantity: '5', priceSetId: 'ps2' })], VND).body).not.toBeNull();
  });
  it('lists only rule-free prices as editable rows, at the currency precision', () => {
    const rows = toPriceRows([{ priceSetId: 'ps1', currencyCode: 'USD', amount: 4.5, hasRules: false }, { priceSetId: 'ps2', currencyCode: 'VND', amount: 5, hasRules: true }], VND);
    expect(rows.map((r) => [r.priceSetId, r.amount])).toEqual([['ps1', '4.50']]);
  });
});
