import { describe, expect, it } from 'vitest';
import { canChangeDay, checkOperatingDay, entryTypeLabel } from './operating-day.js';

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
