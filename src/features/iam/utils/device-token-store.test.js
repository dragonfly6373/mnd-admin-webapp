import { describe, expect, it } from 'vitest';
import { createDeviceTokenStore, DEVICE_TOKEN_KEY } from './device-token-store.js';

function memoryStorage() {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), map };
}

describe('device token store (decision D2)', () => {
  it('persists only under its own key', () => {
    const storage = memoryStorage();
    const store = createDeviceTokenStore(() => storage);
    expect(store.get()).toBeNull();
    store.set('dt-1');
    expect(storage.map).toEqual(new Map([[DEVICE_TOKEN_KEY, 'dt-1']]));
    expect(store.get()).toBe('dt-1');
    store.set(null); // never overwrites with nothing
    expect(store.get()).toBe('dt-1');
    store.clear();
    expect(store.get()).toBeNull();
  });

  it('degrades to "no device token" when storage throws or is missing', () => {
    const throwing = { getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('QuotaExceeded'); }, removeItem() { throw new Error('x'); } };
    const store = createDeviceTokenStore(() => throwing);
    expect(() => store.set('dt')).not.toThrow();
    expect(store.get()).toBeNull();
    expect(() => store.clear()).not.toThrow();
    expect(createDeviceTokenStore(() => { throw new Error('blocked'); }).get()).toBeNull();
    expect(createDeviceTokenStore(() => undefined).get()).toBeNull();
  });
});
