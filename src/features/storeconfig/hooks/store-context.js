import { createContext, useContext } from 'react';

export const StoreContext = createContext(null);

/**
 * The store the admin is working in, from GET /iam/me (TASK-020):
 *   { status, storeId, permissions, stores, setStoreId, error, retry, kind, kindPending, isMarketStall }
 * - `status`: a `StoreStatus` value; `storeId` is set only when it is 'ready'.
 * - `permissions`: the caller's permission codes in the current store (a rendering hint; the backend decides).
 * - `stores`: every store the caller has grants in, `[{ storeId, permissions }]`.
 * - `setStoreId(id)`: switch store and remember it in this browser; ignored for a store not in `stores`.
 * - `kind` (TASK-026): the current store's `StoreKind` from GET /stores/{storeId}, `standard` for any unknown value,
 *   `null` while the summary loads (`kindPending`) or when it cannot be read. `isMarketStall` is true only for a
 *   stall. A stall's store codes do not reach shared resources, but platform codes do: combine it with
 *   `useAccess().grants.platform` (backend E03-T15).
 */
export function useCurrentStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useCurrentStore() must be used inside <StoreProvider>');
  return value;
}
