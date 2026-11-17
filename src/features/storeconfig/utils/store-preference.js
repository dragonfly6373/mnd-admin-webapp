// PROVISIONAL store selection (TASK-019 decision D2). Until GET /iam/me lists the stores a person can work in
// (ADMIN-REQ-2026-11-17-current-identity-permissions), the user enters a store ID and this browser remembers it.
// A store ID is an identifier, not a secret. Every access is guarded: blocked storage just means asking again.
export const STORE_ID_KEY = 'mnd-admin.store-id';

/** Same limits as the backend's store path parameter checks; no whitespace. */
export function normalizeStoreId(value) {
  const id = typeof value === 'string' ? value.trim() : '';
  return id && id.length <= 255 && !/\s/.test(id) ? id : null;
}

export function createStorePreference(getStorage = () => globalThis.localStorage) {
  return {
    get() {
      try {
        return normalizeStoreId(getStorage()?.getItem(STORE_ID_KEY));
      } catch {
        return null;
      }
    },
    set(id) {
      try {
        if (id) getStorage()?.setItem(STORE_ID_KEY, id);
        else getStorage()?.removeItem(STORE_ID_KEY);
      } catch {
        // not remembered; the picker asks again next time
      }
    },
  };
}
