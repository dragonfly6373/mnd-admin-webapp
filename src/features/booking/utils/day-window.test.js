import { describe, expect, it } from 'vitest';
import { daysInRange, defaultSlotDays, rosterWindow, slotWindow } from './day-window.js';

describe('day windows', () => {
  it('defaults to a week starting today', () => {
    expect(defaultSlotDays(new Date(2026, 11, 30))).toEqual({ from: '2026-12-30', to: '2027-01-05' });
  });
  it('counts both ends and caps the slot window at 31 days', () => {
    expect(daysInRange('2026-12-01', '2026-12-01')).toBe(1);
    expect(slotWindow('2026-12-01', '2026-12-31').error).toBeUndefined();
    expect(slotWindow('2026-12-01', '2027-01-01').error).toMatch(/at most 31/);
    expect(slotWindow('2026-12-05', '2026-12-01').error).toMatch(/before/);
  });
  it('sends an inclusive start and an exclusive end', () => {
    const w = slotWindow('2026-12-01', '2026-12-01');
    expect(new Date(w.to) - new Date(w.from)).toBeGreaterThanOrEqual(23 * 3600 * 1000);
  });
  it('allows an open roster window and caps an explicit pair at 92 days', () => {
    expect(rosterWindow('', '')).toEqual({ from: undefined, to: undefined });
    expect(rosterWindow('2026-01-01', '2026-06-01').error).toMatch(/at most 92/);
  });
});
