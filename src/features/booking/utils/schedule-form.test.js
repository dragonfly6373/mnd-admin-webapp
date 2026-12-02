import { describe, expect, it } from 'vitest';
import { newRule, toBlackoutBody, toRuleRows, toScheduleBody, validateBlackout, validateRules } from './schedule-form.js';

const row = (over) => ({ ...newRule(1), ...over });

describe('schedule form', () => {
  it('turns rows into the PUT body with HH:mm:ss times and optional dates', () => {
    expect(toScheduleBody([row({ weekday: '2', opensAt: '08:30', closesAt: '12:00', validFrom: '2026-12-10' })])).toEqual({
      rules: [{ weekday: 2, opensAt: '08:30:00', closesAt: '12:00:00', validFrom: '2026-12-10' }],
    });
    expect(toScheduleBody([])).toEqual({ rules: [] });
  });

  it('reads saved rules back into rows', () => {
    const [r] = toRuleRows([{ id: 'x', weekday: 3, opensAt: '09:00:00', closesAt: '17:00:00', validFrom: '2026-12-01', validTo: null }]);
    expect(r).toMatchObject({ weekday: '3', opensAt: '09:00', closesAt: '17:00', validFrom: '2026-12-01', validTo: '' });
  });

  it('checks closing after opening and date order', () => {
    const errors = validateRules([row({ opensAt: '10:00', closesAt: '10:00' }), row({ weekday: '2', validFrom: '2026-12-05', validTo: '2026-12-01' })]);
    expect(errors['rules.0.closesAt']).toBeTruthy();
    expect(errors['rules.1.validTo']).toBeTruthy();
  });

  it('flags overlapping windows on one weekday but not on different days or back to back', () => {
    expect(validateRules([row({ opensAt: '09:00', closesAt: '12:00' }), row({ opensAt: '11:00', closesAt: '14:00' })])['rules.1.opensAt']).toMatch(/Overlaps row 1/);
    expect(validateRules([row({ opensAt: '09:00', closesAt: '12:00' }), row({ weekday: '2', opensAt: '11:00', closesAt: '14:00' })])).toEqual({});
    expect(validateRules([row({ opensAt: '09:00', closesAt: '12:00' }), row({ opensAt: '12:00', closesAt: '14:00' })])).toEqual({});
  });

  it('checks a blackout and sends UTC instants', () => {
    expect(validateBlackout({ startsAt: '', endsAt: '', reason: '' })).toEqual({ startsAt: expect.any(String), endsAt: expect.any(String) });
    expect(validateBlackout({ startsAt: '2026-12-02T10:00', endsAt: '2026-12-02T09:00', reason: '' }).endsAt).toMatch(/after the start/);
    const body = toBlackoutBody({ startsAt: '2026-12-02T10:00', endsAt: '2026-12-02T12:00', reason: ' holiday ' });
    expect(body.reason).toBe('holiday');
    expect(body.startsAt).toMatch(/Z$/);
  });
});
