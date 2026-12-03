import { describe, expect, it } from 'vitest';
import { checkRule, ruleDraft, windowLabel } from './intent-rule-form.js';

const rule = { id: 'r1', intentCode: 'BREAKFAST', phrases: ['pho', 'bun'], categoryIds: ['c1'], windowStart: '06:00', windowEnd: '10:00', priority: 5 };

describe('checkRule: create', () => {
  it('builds a body with upper case code, one phrase per line, no window when empty', () => {
    const { body } = checkRule({ ...ruleDraft(), intentCode: ' breakfast ', phrases: 'Phở\nbún\nPhở\n', priority: '3' });
    expect(body).toEqual({ intentCode: 'BREAKFAST', phrases: ['Phở', 'bún'], categoryIds: [], priority: 3 });
  });
  it('refuses a bad code, no phrases, one window end, equal ends, a bad time and a priority out of range', () => {
    const base = { ...ruleDraft(), intentCode: 'A', phrases: 'x' };
    expect(checkRule({ ...base, intentCode: 'bad code' }).errors.intentCode).toBeTruthy();
    expect(checkRule({ ...base, phrases: ' ' }).errors.phrases).toBeTruthy();
    expect(checkRule({ ...base, windowStart: '06:00' }).errors.windowStart).toBeTruthy();
    expect(checkRule({ ...base, windowStart: '06:00', windowEnd: '06:00' }).errors.windowStart).toBeTruthy();
    expect(checkRule({ ...base, windowStart: '25:00', windowEnd: '06:00' }).errors.windowStart).toBeTruthy();
    expect(checkRule({ ...base, priority: '1001' }).errors.priority).toBeTruthy();
    expect(checkRule({ ...base, priority: '-1' }).errors.priority).toBeTruthy();
    expect(checkRule({ ...base, phrases: Array.from({ length: 21 }, (_, i) => `p${i}`).join('\n') }).errors.phrases).toBeTruthy();
  });
});

describe('checkRule: update', () => {
  it('sends nothing for an untouched rule and only the changed fields otherwise', () => {
    expect(checkRule(ruleDraft(rule), rule).body).toBeNull();
    expect(checkRule({ ...ruleDraft(rule), priority: '9', windowEnd: '11:00' }, rule).body).toEqual({ windowStart: '06:00', windowEnd: '11:00', priority: 9 });
  });
  it('clears the window with clearWindow', () => {
    expect(checkRule({ ...ruleDraft(rule), windowStart: '', windowEnd: '' }, rule).body).toEqual({ clearWindow: true });
  });
});

describe('windowLabel', () => {
  it('names the window or any time', () => {
    expect(windowLabel(rule)).toBe('06:00 to 10:00');
    expect(windowLabel({ windowStart: null })).toBe('Any time');
  });
});
