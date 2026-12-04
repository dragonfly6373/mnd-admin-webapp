import { describe, expect, it } from 'vitest';
import { checkScope, hiddenScopeIds, scopeBody, scopeChanged, toScopeDraft } from './scope-form.js';

describe('staff location scope form', () => {
  it('unrestricted sends an empty list; limited sends the sorted set once each', () => {
    expect(scopeBody({ restricted: false, ids: ['b', 'a'] })).toEqual([]);
    expect(scopeBody({ restricted: true, ids: ['b', 'a', 'b'] })).toEqual(['a', 'b']);
  });

  it('is changed only when the effective scope differs', () => {
    const saved = { restricted: true, locationIds: ['b', 'a'] };
    expect(scopeChanged(saved, toScopeDraft(saved))).toBe(false);
    expect(scopeChanged(saved, { restricted: true, ids: ['a'] })).toBe(true);
    expect(scopeChanged(saved, { restricted: false, ids: ['a', 'b'] })).toBe(true);
    expect(scopeChanged({ restricted: false, locationIds: [] }, { restricted: false, ids: ['a'] })).toBe(false); // ids are ignored while unrestricted
  });

  it('refuses a limited scope with no location, because [] would remove the limit', () => {
    expect(checkScope({ restricted: true, ids: [] }, ['a']).error).toMatch(/Choose at least one/);
    expect(checkScope({ restricted: true, ids: ['x'] }, ['a']).error).toMatch(/not available/);
    expect(checkScope({ restricted: true, ids: ['a'] }, ['a'])).toEqual({ locationIds: ['a'] });
    expect(checkScope({ restricted: false, ids: [] }, ['a'])).toEqual({ locationIds: [] });
  });

  it('finds saved locations the caller cannot see', () => {
    expect(hiddenScopeIds({ locationIds: ['a', 'z'] }, ['a', 'b'])).toEqual(['z']);
  });
});
