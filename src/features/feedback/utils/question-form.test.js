import { describe, expect, it } from 'vitest';
import { blankDraft, changeType, checkDraft, checkShowIf, draftFromVersion, moveRow, newQuestion, sameDraft, toVersionBody, withLabel } from './question-form.js';

const VERSION = {
  version: 2, respondentMode: 'identified', defaultLocale: 'vi', profilePlacement: 'last',
  profileFields: [{ field: 'age', requirement: 'optional' }],
  questions: [
    { key: 'nps', type: 'nps', label: { vi: 'Giới thiệu?', en: 'Recommend?' }, required: true, page: 1, benchmarkKey: 'nps.overall' },
    { key: 'why', type: 'single_choice', label: { vi: 'Lý do' }, required: false, page: 2, options: [{ key: 'a', label: { vi: 'Giá' } }, { key: 'b', label: { vi: 'Giao' } }], showIf: { questionKey: 'nps', op: 'lte', value: 6 } },
  ],
};

describe('question draft', () => {
  it('round-trips a version without changing it, and keeps other locales and the benchmark', () => {
    const draft = draftFromVersion(VERSION);
    expect(draft.questions[0].keyLocked).toBe(true);
    const body = toVersionBody(draft, 7);
    expect(body.version).toBe(7);
    expect(body.questions[0]).toEqual({ key: 'nps', type: 'nps', label: { vi: 'Giới thiệu?', en: 'Recommend?' }, required: true, page: 1, benchmarkKey: 'nps.overall' });
    expect(body.questions[1]).toMatchObject({ page: 2, showIf: { questionKey: 'nps', op: 'lte', value: 6 }, options: [{ key: 'a', label: { vi: 'Giá' } }, { key: 'b', label: { vi: 'Giao' } }] });
    expect(body.profileFields).toEqual([{ field: 'age', requirement: 'optional' }]);
    expect(body.profilePlacement).toBe('last');
    expect(checkDraft(draft, { open: false })).toMatchObject({ count: 0 });
    expect(sameDraft(draft, draftFromVersion(VERSION))).toBe(true);
  });

  it('writes only the default locale entry of an edited label', () => {
    const map = withLabel({ vi: 'a', en: 'b' }, 'vi', 'c');
    expect(map).toEqual({ vi: 'c', en: 'b' });
  });

  it('adds questions with unique keys on the previous page and swaps option state on a type change', () => {
    const base = blankDraft('vi');
    const a = newQuestion('text', base.questions);
    const b = newQuestion('single_choice', [a]);
    expect(a.key).toBe('q1');
    expect(b.key).toBe('q2');
    expect(b.options).toHaveLength(2);
    const text = changeType(b, 'text');
    expect(text.options).toEqual([]);
    expect(changeType(text, 'multi_choice').options).toHaveLength(2);
  });

  it('mirrors the backend question rules', () => {
    const draft = blankDraft('vi');
    const empty = checkDraft(draft);
    expect(empty.general[0]).toMatch(/1 to 20/);
    const q1 = { ...newQuestion('single_choice', []), key: 'Bad Key', label: { vi: '' } };
    const q2 = { ...newQuestion('text', [q1]), key: 'q1x', label: { vi: 'ok' }, maxLength: '2001', page: 3 };
    const q3 = { ...newQuestion('nps', [q1, q2]), key: 'q1x', label: { vi: 'ok' }, benchmarkKey: 'x' };
    const result = checkDraft({ ...draft, questions: [q1, q2, q3] });
    expect(result.rows[q1.id]).toMatchObject({ key: expect.any(String), label: expect.any(String) });
    expect(Object.keys(result.rows[q1.id].optionRows)).toHaveLength(2);
    expect(result.rows[q2.id]).toMatchObject({ maxLength: expect.any(String), page: expect.any(String) });
    expect(result.rows[q3.id].key).toMatch(/already uses/);
    expect(result.rows[q3.id].benchmarkKey).toMatch(/platform template/);
    expect(checkDraft({ ...draft, questions: [{ ...q3, key: 'nps1', page: 1, benchmarkKey: 'nps.overall' }] }, { template: true }).rows).toEqual({});
  });

  it('refuses a first question off page 1, a page that jumps, and the open mode where it is not allowed', () => {
    const draft = draftFromVersion(VERSION);
    draft.questions[0].page = 2;
    expect(checkDraft(draft).rows[draft.questions[0].id].page).toBeTruthy();
    const jump = draftFromVersion({ ...VERSION, questions: [{ ...VERSION.questions[0], benchmarkKey: undefined }, { ...VERSION.questions[1], page: 3, showIf: undefined }] });
    expect(checkDraft(jump).rows[jump.questions[1].id].page).toBeTruthy();
    expect(checkDraft({ ...draft, respondentMode: 'open' }, { open: false }).mode).toBeTruthy();
    expect(checkDraft({ ...blankDraft(), profileFields: { name: 'required' } }).fields).toMatch(/optional/);
  });

  it('checks show-if conditions on earlier questions only', () => {
    const earlier = new Map([['nps', { key: 'nps', type: 'nps', options: [] }], ['why', { key: 'why', type: 'single_choice', options: [{ key: 'a' }] }], ['t', { key: 't', type: 'text', options: [] }]]);
    expect(checkShowIf({ questionKey: 'nps', op: 'lte', value: 6 }, earlier)).toBeNull();
    expect(checkShowIf({ questionKey: 'nps', op: 'lte', value: 11 }, earlier)).toMatch(/0 to 10/);
    expect(checkShowIf({ questionKey: 'later', op: 'eq', value: 1 }, earlier)).toMatch(/earlier/);
    expect(checkShowIf({ questionKey: 'why', op: 'eq', value: 'zz' }, earlier)).toMatch(/options/);
    expect(checkShowIf({ questionKey: 'why', op: 'lte', value: 'a' }, earlier)).toMatch(/scale/);
    expect(checkShowIf({ questionKey: 'why', op: 'in', value: ['a'] }, earlier)).toBeNull();
    expect(checkShowIf({ questionKey: 't', op: 'answered' }, earlier)).toBeNull();
    expect(checkShowIf({ questionKey: 't', op: 'answered', value: 'x' }, earlier)).toBeTruthy();
    expect(checkShowIf({ all: [{ questionKey: 'nps', op: 'gte', value: 9 }, { any: [{ questionKey: 't', op: 'answered' }] }] }, earlier)).toBeNull();
    expect(checkShowIf({ all: [] }, earlier)).toBeTruthy();
    expect(checkShowIf({ all: [{ all: [{ all: [{ all: [{ questionKey: 't', op: 'answered' }] }] }] }] }, earlier)).toMatch(/nested/);
  });

  it('flags a condition that points at a question moved after it', () => {
    const draft = draftFromVersion({ ...VERSION, questions: [{ ...VERSION.questions[0], benchmarkKey: undefined }, { ...VERSION.questions[1], page: 1 }] });
    expect(checkDraft(draft).count).toBe(0);
    draft.questions = moveRow(draft.questions, 1, -1);
    expect(checkDraft(draft).rows[draft.questions[0].id].showIf).toMatch(/earlier/);
    expect(moveRow(draft.questions, 0, -1)).toBe(draft.questions);
  });
});

describe('show-if editor model', () => {
  const leaf = { questionKey: 'nps', op: 'lte', value: 6 };
  it('reads none, one test and a flat group; nested groups are complex', async () => {
    const { showIfToTests, testsToShowIf, opsFor, blankTest, scaleValue } = await import('./question-form.js');
    expect(showIfToTests(null)).toBeNull();
    expect(showIfToTests(leaf)).toEqual({ mode: 'all', tests: [leaf] });
    expect(showIfToTests({ any: [leaf, leaf] })).toEqual({ mode: 'any', tests: [leaf, leaf] });
    expect(showIfToTests({ all: [{ any: [leaf] }] })).toBe('complex');
    expect(testsToShowIf('all', [])).toBeNull();
    expect(testsToShowIf('any', [leaf])).toBe(leaf);
    expect(testsToShowIf('any', [leaf, leaf])).toEqual({ any: [leaf, leaf] });
    expect(opsFor('nps')).toContain('lte');
    expect(opsFor('single_choice')).not.toContain('gte');
    expect(opsFor('text')).toEqual(['eq', 'answered']);
    expect(blankTest({ key: 'why', type: 'single_choice', options: [{ key: 'a' }] })).toEqual({ questionKey: 'why', op: 'eq', value: 'a' });
    expect(scaleValue(' 7 ')).toBe(7);
    expect(scaleValue('x')).toBe('x');
  });
});
