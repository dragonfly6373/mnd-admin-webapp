import { useMemo, useState } from 'react';
import { StoreContext } from '../hooks/store-context.js';
import { createStorePreference } from '../utils/store-preference.js';

/** Holds the current store (provisional manual selection, TASK-019 D2). `preference` is injectable for tests. */
export function StoreProvider({ children, preference: provided }) {
  const [preference] = useState(() => provided ?? createStorePreference());
  const [storeId, setStoreIdState] = useState(() => preference.get());
  const value = useMemo(
    () => ({
      storeId,
      provisional: true,
      setStoreId: (id) => {
        preference.set(id);
        setStoreIdState(id);
      },
    }),
    [storeId, preference],
  );
  return <StoreContext value={value}>{children}</StoreContext>;
}
