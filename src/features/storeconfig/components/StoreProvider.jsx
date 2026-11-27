import { useEffect, useMemo, useState } from 'react';
import { useCurrentIdentity } from '@features/iam';
import { StoreContext } from '../hooks/store-context.js';
import { useStoreSummary } from '../hooks/useStoreSummaries.js';
import { storeKindOf, StoreKind } from '../utils/store-kind.js';
import { createStorePreference } from '../utils/store-preference.js';
import { resolveCurrentStore, StoreStatus } from '../utils/store-selection.js';

const NO_STORES = Object.freeze([]);

/**
 * Holds the current store (TASK-020). The stores come from GET /iam/me; the choice is remembered in this browser.
 * The store's kind comes from its summary, GET /stores/{storeId} (TASK-026). `preference` is injectable for tests.
 */
export function StoreProvider({ children, preference: provided }) {
  const [preference] = useState(() => provided ?? createStorePreference());
  const [preferred, setPreferred] = useState(() => preference.get());
  const { me, error, refetch } = useCurrentIdentity();
  const stores = me?.stores ?? null;
  const { status, storeId, stalePreference } = resolveCurrentStore({ stores, preferred });
  const summary = useStoreSummary(storeId);
  const kind = storeKindOf(summary.data);
  const kindPending = Boolean(storeId) && summary.isPending;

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
      kind,
      kindPending,
      isMarketStall: kind === StoreKind.MARKET_STALL,
      retry: () => refetch(),
      setStoreId: (id) => {
        if (!list.some((s) => s.storeId === id)) return;
        preference.set(id);
        setPreferred(id);
      },
    };
  }, [stores, error, status, storeId, refetch, preference, kind, kindPending]);

  return <StoreContext value={value}>{children}</StoreContext>;
}
