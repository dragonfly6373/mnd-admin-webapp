import { describe, expect, it } from 'vitest';
import { distributionText, headline, labelFor, resultsParams, SUPPRESSED_TEXT } from './survey-results.js';

describe('survey result text', () => {
  it('shows the right headline per type and never a suppressed number', () => {
    expect(headline({ type: 'nps', nps: 42 })).toBe('NPS 42');
    expect(headline({ type: 'csat', csat: 80 })).toBe('80% satisfied');
    expect(headline({ type: 'rating', mean: '4.2' })).toBe('Mean 4.20');
    expect(headline({ type: 'text', textAnswers: 3 })).toBe('3 text answers');
    expect(headline({ type: 'single_choice', answered: 9 })).toBe('9 answers');
    expect(headline({ type: 'nps', suppressed: true, nps: 50 })).toBe(SUPPRESSED_TEXT);
  });

  it('lists distribution cells and hides suppressed ones', () => {
    expect(distributionText([{ value: 'a', count: 5 }, { value: 'b', suppressed: true }])).toBe('a: 5 · b: hidden');
    expect(distributionText(null)).toBe('');
  });

  it('finds a question label in the default language, else the key', () => {
    const version = { defaultLocale: 'vi', questions: [{ key: 'q1', label: { vi: 'Xin chào' } }] };
    expect(labelFor(version, 'q1')).toBe('Xin chào');
    expect(labelFor(version, 'zz')).toBe('zz');
    expect(labelFor(undefined, 'q1')).toBe('q1');
  });

  it('builds a query with only the filled filters', () => {
    expect(resultsParams({ includeFlagged: true })).toEqual({});
    expect(resultsParams({ includeFlagged: false, groupBy: 'city', interval: 'week', version: '2' }))
      .toMatchObject({ includeFlagged: false, groupBy: 'city', interval: 'week', version: '2' });
  });
});
