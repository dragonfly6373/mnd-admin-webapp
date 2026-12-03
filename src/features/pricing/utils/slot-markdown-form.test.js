import { describe, expect, it } from 'vitest';
import { checkPreview, checkRule, newTier, tierText, toRuleForm } from './slot-markdown-form.js';

const valid = () => ({ ...toRuleForm(null), name: ' Late court ', tiers: [{ ...newTier(), minMinutes: '0', maxMinutes: '120', discount: '20', occupancy: '50', multiplier: '' }] });

describe('checkRule', () => {
  it('builds the body in basis points and trims the name', () => {
    const { body } = checkRule(valid());
    expect(body).toMatchObject({ name: 'Late court', resourceKinds: ['FACILITY'], resourceIds: null, weekdays: [1, 2, 3, 4, 5, 6, 7], windowStart: '06:00', windowEnd: '22:00', status: 'draft', priority: 0, floorAmount: null, currencyCode: null });
    expect(body.tiers).toEqual([{ minMinutesToStart: 0, maxMinutesToStart: 120, maxOccupancyBp: 5000, discountBp: 2000, multiplierBp: null }]);
    expect(body.version).toBeUndefined();
  });
  it('sends the version on a replace and a floor as an exact string at the currency precision', () => {
    const { body } = checkRule({ ...valid(), currencyCode: 'usd', floorAmount: '5,5' }, { precisions: new Map([['USD', 2]]), version: 3 });
    expect(body.floorAmount).toBe('5.50');
    expect(body.currencyCode).toBe('USD');
    expect(body.version).toBe(3);
  });
  it('refuses overlapping tiers, a floor without a currency and a window that ends first', () => {
    const f = valid();
    f.tiers.push({ ...newTier(), minMinutes: '60', maxMinutes: '', discount: '10' });
    expect(checkRule(f).errors.tiers).toMatch(/overlap/);
    expect(checkRule({ ...valid(), floorAmount: '10' }).errors.currencyCode).toBeTruthy();
    expect(checkRule({ ...valid(), windowEnd: '05:00' }).errors.windowEnd).toBeTruthy();
    expect(checkRule({ ...valid(), tiers: [{ ...newTier(), discount: '100' }] }).errors['tiers.0.discount']).toBeTruthy();
  });
});

describe('rule text and preview', () => {
  it('reads a stored rule back as percentages', () => {
    const f = toRuleForm({ name: 'r', resourceKinds: ['SESSION'], weekdays: [6, 7], windowStart: '08:00:00', windowEnd: '12:00:00', status: 'active', priority: 2, tiers: [{ id: 't1', minMinutesToStart: 30, maxMinutesToStart: null, maxOccupancyBp: null, discountBp: 1250, multiplierBp: 10000 }] });
    expect(f.tiers[0]).toMatchObject({ discount: '12.5', multiplier: '', maxMinutes: '' });
    expect(f.windowStart).toBe('08:00');
    expect(tierText({ minMinutesToStart: 30, maxMinutesToStart: null, discountBp: 1250, multiplierBp: 10000, maxOccupancyBp: null })).toBe('30+ min before: 12.5% off');
  });
  it('checks the preview inputs', () => {
    const f = { resourceKind: 'FACILITY', resourceId: 'r1', slotStartsAt: '2026-12-05T18:00', timeZone: 'Asia/Ho_Chi_Minh', occupancy: '40', baseAmount: '200000', currencyCode: 'vnd' };
    expect(checkPreview(f, { precision: 0 }).body).toMatchObject({ resourceId: 'r1', occupancyBp: 4000, baseAmount: '200000', currencyCode: 'VND', currencyPrecision: 0 });
    expect(checkPreview({ ...f, baseAmount: '1.5' }, { precision: 0 }).errors.baseAmount).toBeTruthy();
  });
});
