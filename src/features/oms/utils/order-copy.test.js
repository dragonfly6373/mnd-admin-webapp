import { describe, expect, it } from 'vitest';
import { checkCancelReason, mayCancelUncollected, normalizeSearch, orderLabel } from './order-copy.js';

describe('orderLabel', () => {
  it("prefers the store's own number, then the display number, then the ID", () => {
    expect(orderLabel({ id: 'o1', displayId: 7, customDisplayId: 'WEB-7' })).toBe('WEB-7');
    expect(orderLabel({ id: 'o1', displayId: 0, customDisplayId: null })).toBe('#0');
    expect(orderLabel({ id: 'o1', displayId: null, customDisplayId: null })).toBe('o1');
  });
});

describe('normalizeSearch', () => {
  it('trims and keeps within the backend limit', () => {
    expect(normalizeSearch('  1042 ')).toBe('1042');
    expect(normalizeSearch('x'.repeat(400))).toHaveLength(320);
  });
});

describe('mayCancelUncollected (backend E08-T15)', () => {
  const ful = (overrides = {}) => ({ id: 'f1', packedAt: null, shippedAt: null, deliveredAt: null, canceledAt: null, ...overrides });
  it('offers it for a pending order with nothing shipped; the backend decides provider and payment', () => {
    expect(mayCancelUncollected({ status: 'pending', fulfillments: [] })).toBe(true);
    expect(mayCancelUncollected({ status: 'requires_action', fulfillments: [ful({ packedAt: 'x' })] })).toBe(true);
    expect(mayCancelUncollected({ status: 'pending', fulfillments: [ful({ shippedAt: 'x', canceledAt: 'y' })] })).toBe(true);
  });
  it('not for other statuses, or once anything has shipped, been delivered or handed over', () => {
    for (const status of ['completed', 'canceled', 'archived', 'draft']) expect(mayCancelUncollected({ status, fulfillments: [] })).toBe(false);
    expect(mayCancelUncollected({ status: 'pending', fulfillments: [ful(), ful({ shippedAt: 'x' })] })).toBe(false);
    expect(mayCancelUncollected({ status: 'pending', fulfillments: [ful({ deliveredAt: 'x' })] })).toBe(false);
    expect(mayCancelUncollected(undefined)).toBe(false);
  });
});

describe('checkCancelReason', () => {
  it('is optional and trimmed, at most 500 characters', () => {
    expect(checkCancelReason('  ')).toEqual({ reason: null });
    expect(checkCancelReason(undefined)).toEqual({ reason: null });
    expect(checkCancelReason(' Buyer never came ')).toEqual({ reason: 'Buyer never came' });
    expect(checkCancelReason(` ${'x'.repeat(500)} `)).toEqual({ reason: 'x'.repeat(500) });
    expect(checkCancelReason('x'.repeat(501))).toEqual({ error: 'Use at most 500 characters.' });
  });
});
