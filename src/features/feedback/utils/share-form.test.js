import { describe, expect, it } from 'vitest';
import { shareState, toShareBody, validateShare } from './share-form.js';

const FORM = { audience: 'respondents', release: 'after_close', expiresAt: '', includeFeaturedText: false, subset: false, questionKeys: [] };

describe('share form', () => {
  it('refuses "anyone" with "after the person has answered"', () => {
    expect(validateShare({ ...FORM, audience: 'anyone', release: 'after_submit' }).release).toMatch(/cannot be released/);
    expect(validateShare(FORM)).toEqual({});
  });
  it('wants a future expiry and at least one question when a subset is chosen', () => {
    expect(validateShare({ ...FORM, expiresAt: '2020-01-01T10:00' }, Date.parse('2026-12-03T00:00:00Z')).expiresAt).toMatch(/future/);
    expect(validateShare({ ...FORM, subset: true }).questionKeys).toBeTruthy();
  });
  it('sends null for every question and an ISO instant for the expiry', () => {
    expect(toShareBody(FORM)).toEqual({ audience: 'respondents', release: 'after_close', expiresAt: null, includeFeaturedText: false, questionKeys: null });
    expect(toShareBody({ ...FORM, subset: true, questionKeys: ['q1'], expiresAt: '2030-01-01T10:00' }).expiresAt).toMatch(/Z$/);
  });
  it('names the state of a link', () => {
    const now = Date.parse('2026-12-03T00:00:00Z');
    expect(shareState({ revokedAt: '2026-12-01T00:00:00Z' }, now).label).toBe('Revoked');
    expect(shareState({ expiresAt: '2026-12-02T00:00:00Z' }, now).label).toBe('Expired');
    expect(shareState({ expiresAt: null }, now).label).toBe('Live');
  });
});
