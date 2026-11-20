import { createContext, useContext } from 'react';

export const StoreContext = createContext(null);

/**
 * The store the admin is working in, from GET /iam/me (TASK-020):
 *   { status, storeId, permissions, stores, setStoreId, error, retry }
 * - `status`: a `StoreStatus` value; `storeId` is set only when it is 'ready'.
 * - `permissions`: the caller's permission codes in the current store (a rendering hint; the backend decides).
 * - `stores`: every store the caller has grants in, `[{ storeId, permissions }]`.
 * - `setStoreId(id)`: switch store and remember it in this browser; ignored for a store not in `stores`.
 */
export function useCurrentStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useCurrentStore() must be used inside <StoreProvider>');
  return value;
}
