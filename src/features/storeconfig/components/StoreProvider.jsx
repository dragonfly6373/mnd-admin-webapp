import { useEffect, useMemo, useState } from 'react';
import { useCurrentIdentity } from '@features/iam';
import { StoreContext } from '../hooks/store-context.js';
import { createStorePreference } from '../utils/store-preference.js';
import { resolveCurrentStore, StoreStatus } from '../utils/store-selection.js';

const NO_STORES = Object.freeze([]);

/**
 * Holds the current store (TASK-020). The stores come from GET /iam/me; the choice is remembered in this browser.
 * `preference` is injectable for tests.
 */
export function StoreProvider({ children, preference: provided }) {
  const [preference] = useState(() => provided ?? createStorePreference());
  const [preferred, setPreferred] = useState(() => preference.get());
  const { me, error, refetch } = useCurrentIdentity();
  const stores = me?.stores ?? null;
  const { status, storeId, stalePreference } = resolveCurrentStore({ stores, preferred });

  useEffect(() => {
    if (stalePreference) preference.set(null);
  }, [stalePreference, preference]);

  const value = useMemo(() => {
    const list = stores ?? NO_STORES;
    return {
      status: stores || !error ? status : StoreStatus.ERROR,
      storeId,
      permissions: list.find((s) => s.storeId === storeId)?.permissions ?? NO_STORES,
      stores: list,
      error: stores ? null : error,
      retry: () => refetch(),
      setStoreId: (id) => {
        if (!list.some((s) => s.storeId === id)) return;
        preference.set(id);
        setPreferred(id);
      },
    };
  }, [stores, error, status, storeId, refetch, preference]);

  return <StoreContext value={value}>{children}</StoreContext>;
}
