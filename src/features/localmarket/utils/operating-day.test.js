import { describe, expect, it } from 'vitest';
import { canChangeDay, checkAdjustment, checkDailyFee, checkOperatingDay, checkTopUp, entryTypeLabel } from './operating-day.js';

describe('operating day', () => {
  it('builds the call and checks the times', () => {
    expect(checkOperatingDay({ date: '2026-12-10', opening: '06:00', closing: '21:00' }).body).toEqual({ date: '2026-12-10', opening: '06:00', closing: '21:00' });
    expect(checkOperatingDay({ date: '', opening: '06:00', closing: '21:00' }).errors.date).toBeTruthy();
    expect(checkOperatingDay({ date: '2026-12-10', opening: '21:00', closing: '06:00' }).errors.closing).toBeTruthy();
    expect(checkOperatingDay({ date: '2026-12-10', opening: '', closing: '06:00' }).errors.opening).toBeTruthy();
  });
  it('lets only scheduled days change and names known entry types', () => {
    expect(canChangeDay({ feeStatus: 'SCHEDULED' })).toBe(true);
    expect(canChangeDay({ feeStatus: 'PAID' })).toBe(false);
    expect(entryTypeLabel('TOP_UP')).toBe('Top-up');
    expect(entryTypeLabel('OTHER')).toBe('OTHER');
  });
});


describe('platform fee checks', () => {
  it('builds a top-up and refuses a bad one', () => {
    expect(checkTopUp({ amount: '200000', bankReference: ' VCB1 ', transferredOn: '2026-12-01' }).body).toEqual({ amount: 200000, bankReference: 'VCB1', transferredOn: '2026-12-01' });
    expect(checkTopUp({ amount: '0', bankReference: '', transferredOn: '' }).errors).toMatchObject({ amount: expect.any(String), bankReference: expect.any(String), transferredOn: expect.any(String) });
  });
  it('allows a negative adjustment but not zero, and needs a reason', () => {
    expect(checkAdjustment({ amount: '-5000', reason: 'Refund' }).body).toEqual({ amount: -5000, reason: 'Refund' });
    expect(checkAdjustment({ amount: '0', reason: 'x' }).errors.amount).toBeTruthy();
    expect(checkAdjustment({ amount: '10', reason: ' ' }).errors.reason).toBeTruthy();
  });
  it('clears the override when empty', () => {
    expect(checkDailyFee('')).toEqual({ dailyFeeOverride: null });
    expect(checkDailyFee('0')).toEqual({ dailyFeeOverride: 0 });
    expect(checkDailyFee('1.5').errors.dailyFeeOverride).toBeTruthy();
  });
});
