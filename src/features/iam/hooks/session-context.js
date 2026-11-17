import { createContext, useContext, useSyncExternalStore } from 'react';

export const SessionContext = createContext(null);

/** The session store from the nearest <SessionProvider>. */
export function useSessionStore() {
  const store = useContext(SessionContext);
  if (!store) throw new Error('useSession() must be used inside <SessionProvider>');
  return store;
}

/**
 * Current session snapshot ({ status, busy, failure, … }) plus the store for actions.
 * Never exposes tokens.
 */
export function useSession() {
  const store = useSessionStore();
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  return { ...snapshot, signInKind: store.signInKind, actions: store };
}
