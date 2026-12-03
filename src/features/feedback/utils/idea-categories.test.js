import { describe, expect, it } from 'vitest';
import { categoryRows, checkCategories, sameCategories } from './idea-categories.js';

const row = (code, vi = '', en = '') => ({ key: code || 'k', code, vi, en });

describe('checkCategories', () => {
  it('builds the labels from the filled languages', () => {
    expect(checkCategories([row('menu', 'Thực đơn', 'Menu'), row('other', '', 'Other')]).categories).toEqual([
      { code: 'menu', labels: { vi: 'Thực đơn', en: 'Menu' } },
      { code: 'other', labels: { en: 'Other' } },
    ]);
  });
  it('refuses a bad, repeated or unlabelled code and a list over 20', () => {
    expect(checkCategories([row('Menu', 'a')]).errors.Menu.code).toBeTruthy();
    const dup = checkCategories([{ ...row('a', 'x'), key: '1' }, { ...row('a', 'y'), key: '2' }]);
    expect(dup.errors['2'].code).toBeTruthy();
    expect(checkCategories([row('a')]).errors.a.label).toBeTruthy();
    expect(checkCategories(Array.from({ length: 21 }, (_, i) => ({ ...row(`c${i}`, 'x'), key: `k${i}` }))).errors.list).toBeTruthy();
  });
  it('refuses a label over 60 characters', () => {
    expect(checkCategories([row('a', 'x'.repeat(61))]).categories).toBeNull();
  });
});

describe('sameCategories', () => {
  const saved = { categories: [{ code: 'menu', labels: { vi: 'Thực đơn' } }] };
  it('is true for an untouched list and false after a change', () => {
    expect(sameCategories(categoryRows(saved), saved)).toBe(true);
    expect(sameCategories([{ ...categoryRows(saved)[0], en: 'Menu' }], saved)).toBe(false);
  });
});
