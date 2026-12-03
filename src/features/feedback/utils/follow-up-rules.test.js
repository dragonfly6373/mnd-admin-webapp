import { describe, expect, it } from 'vitest';
import { blankRule, rulesChanged, scaleQuestions, toRulesBody, validateRules } from './follow-up-rules.js';

const QUESTIONS = [{ key: 'nps', type: 'nps' }, { key: 'ces', type: 'ces' }];

describe('follow-up rules', () => {
  it('offers only scale questions', () => {
    expect(scaleQuestions({ current: { questions: [{ key: 'a', type: 'text' }, { key: 'b', type: 'csat' }] } }).map((q) => q.key)).toEqual(['b']);
    expect(scaleQuestions(null)).toEqual([]);
  });
  it('checks name, question, value and range like the backend', () => {
    const ok = { ...blankRule('nps'), key: 'low_nps', value: '6' };
    expect(validateRules([ok], QUESTIONS)).toEqual({});
    const bad = validateRules([{ ...ok, key: 'Low', value: '11' }, { ...ok, id: 'x', key: 'low_nps', questionKey: 'ces', value: 'a' }, { ...ok, id: 'y', key: 'low_nps', value: '2' }], QUESTIONS);
    expect(bad[ok.id].key).toBeTruthy();
    expect(bad[ok.id].value).toMatch(/0 to 10/);
    expect(bad.x.value).toMatch(/whole number/);
    expect(bad.y.key).toMatch(/Another rule/);
  });
  it('sends numbers and trimmed names, and notices a change', () => {
    const rule = { ...blankRule('nps'), key: ' low ', value: '6' };
    expect(toRulesBody([rule], 4)).toEqual({ version: 4, rules: [{ key: 'low', questionKey: 'nps', op: 'lte', value: 6 }] });
    expect(rulesChanged([rule], [{ key: 'low', questionKey: 'nps', op: 'lte', value: 6 }])).toBe(false);
    expect(rulesChanged([], [{ key: 'low', questionKey: 'nps', op: 'lte', value: 6 }])).toBe(true);
  });
});
