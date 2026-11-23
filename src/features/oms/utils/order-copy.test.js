import { describe, expect, it } from 'vitest';
import { normalizeSearch, orderLabel } from './order-copy.js';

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
