import { describe, expect, it } from 'vitest';
import { resolveCurrentStore, StoreStatus } from './store-selection.js';

const stores = (...ids) => ids.map((storeId) => ({ storeId, permissions: [] }));

describe('resolveCurrentStore (TASK-020)', () => {
  it('is loading until /iam/me answers', () => {
    expect(resolveCurrentStore({ stores: null, preferred: 's1' })).toEqual({ status: StoreStatus.LOADING, storeId: null, stalePreference: false });
  });

  it('no stores: none, and a remembered one is stale', () => {
    expect(resolveCurrentStore({ stores: [], preferred: null })).toMatchObject({ status: StoreStatus.NONE, stalePreference: false });
    expect(resolveCurrentStore({ stores: [], preferred: 's1' })).toMatchObject({ status: StoreStatus.NONE, stalePreference: true });
  });

  it('one store is chosen automatically, replacing a stale remembered one', () => {
    expect(resolveCurrentStore({ stores: stores('s1'), preferred: null })).toEqual({ status: StoreStatus.READY, storeId: 's1', stalePreference: false });
    expect(resolveCurrentStore({ stores: stores('s1'), preferred: 'gone' })).toEqual({ status: StoreStatus.READY, storeId: 's1', stalePreference: true });
  });

  it('several stores use the remembered one only while it is listed; otherwise ask', () => {
    expect(resolveCurrentStore({ stores: stores('s1', 's2'), preferred: 's2' })).toEqual({ status: StoreStatus.READY, storeId: 's2', stalePreference: false });
    expect(resolveCurrentStore({ stores: stores('s1', 's2'), preferred: null })).toEqual({ status: StoreStatus.CHOOSE, storeId: null, stalePreference: false });
    expect(resolveCurrentStore({ stores: stores('s1', 's2'), preferred: 's3' })).toEqual({ status: StoreStatus.CHOOSE, storeId: null, stalePreference: true });
  });
});
