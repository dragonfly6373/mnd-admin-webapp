// The store chosen last in this browser (TASK-020), used only while GET /iam/me still lists it
// (see store-selection.js). A store ID is an identifier, not a secret. Every access is guarded: blocked storage
// just means choosing again.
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
        // not remembered; the person chooses again next time
      }
    },
  };
}
