import { describe, expect, it } from 'vitest';
import { checkOverride, EMPTY_OVERRIDE, overrideSummary, toOverrideForm } from './slot-override-form.js';

const valid = { ...EMPTY_OVERRIDE, kinds: [], slotDateFrom: '2026-12-24', slotDateTo: '2026-12-26', currencyCode: 'vnd', amount: '150000', reason: ' Holiday ', status: 'active' };

describe('checkOverride', () => {
  it('builds a fixed-price body with null kinds and resources meaning all', () => {
    const { body } = checkOverride(valid, { precisions: new Map([['VND', 0]]), version: 3 });
    expect(body).toEqual({ resourceKinds: null, resourceIds: null, slotDateFrom: '2026-12-24', slotDateTo: '2026-12-26', windowStart: null, windowEnd: null, mode: 'FIXED', currencyCode: 'VND', amount: '150000', reason: 'Holiday', priority: 0, status: 'active', version: 3 });
  });
  it('drops the price for no markdown and needs both window times', () => {
    const { body } = checkOverride({ ...valid, mode: 'NO_MARKDOWN', currencyCode: '', amount: '', windowStart: '06:00', windowEnd: '10:00' });
    expect(body).toMatchObject({ mode: 'NO_MARKDOWN', currencyCode: null, amount: null, windowStart: '06:00', windowEnd: '10:00' });
    expect(checkOverride({ ...valid, windowStart: '06:00' }).errors.windowEnd).toBeTruthy();
    expect(checkOverride({ ...valid, windowStart: '10:00', windowEnd: '06:00' }).errors.windowEnd).toBeTruthy();
  });
  it('checks the range, the amount and the currency', () => {
    expect(checkOverride({ ...valid, slotDateTo: '2026-12-20' }).errors.slotDateTo).toBeTruthy();
    expect(checkOverride({ ...valid, amount: '1.5' }, { precisions: new Map([['VND', 0]]) }).errors.amount).toBeTruthy();
    expect(checkOverride({ ...valid, currencyCode: '' }).errors.currencyCode).toBeTruthy();
    expect(checkOverride({ ...valid, amount: '' }).errors.amount).toBeTruthy();
  });
});

describe('toOverrideForm and overrideSummary', () => {
  it('round-trips a stored override', () => {
    const f = toOverrideForm({ resourceKinds: ['FACILITY'], resourceIds: ['a', 'b'], slotDateFrom: '2026-12-24', slotDateTo: '2026-12-24', windowStart: '06:00:00', windowEnd: '10:00:00', mode: 'FIXED', currencyCode: 'VND', amount: 150000, reason: null, priority: 2, status: 'active' });
    expect(f).toMatchObject({ kinds: ['FACILITY'], resourceIds: 'a\nb', windowStart: '06:00', amount: '150000', reason: '', priority: '2' });
    expect(overrideSummary({ mode: 'FIXED', amount: 150000, currencyCode: 'VND' })).toBe('Fixed 150000 VND');
    expect(overrideSummary({ mode: 'NO_MARKDOWN' })).toBe('No markdown');
  });
});
