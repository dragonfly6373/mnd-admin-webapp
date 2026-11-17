import { createContext, useContext } from 'react';

export const StoreContext = createContext(null);

/**
 * The store the admin is working in: { storeId, setStoreId, provisional }.
 * `provisional` is true while the ID comes from manual entry rather than GET /iam/me.
 */
export function useCurrentStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useCurrentStore() must be used inside <StoreProvider>');
  return value;
}
