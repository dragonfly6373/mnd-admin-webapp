import { describe, expect, it } from 'vitest';
import { createStorePreference, normalizeStoreId, STORE_ID_KEY } from './store-preference.js';

describe('store preference (provisional, TASK-019 D2)', () => {
  it('normalizes IDs: trimmed, non-empty, no whitespace, at most 255 characters', () => {
    expect(normalizeStoreId('  store_1 ')).toBe('store_1');
    for (const bad of ['', '   ', 'store 1', 'x'.repeat(256), null, 42]) expect(normalizeStoreId(bad)).toBeNull();
  });

  it('remembers the ID under its own key, clears it, and survives blocked storage', () => {
    const map = new Map();
    const storage = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: (k) => map.delete(k) };
    const pref = createStorePreference(() => storage);
    pref.set('store_1');
    expect(map.get(STORE_ID_KEY)).toBe('store_1');
    expect(pref.get()).toBe('store_1');
    pref.set(null);
    expect(pref.get()).toBeNull();
    const blocked = createStorePreference(() => { throw new Error('SecurityError'); });
    expect(blocked.get()).toBeNull();
    expect(() => blocked.set('x')).not.toThrow();
  });
});
