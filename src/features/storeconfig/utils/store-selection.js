// Which store the admin works in (TASK-020). Pure, so the rules are unit-tested apart from React.

export const StoreStatus = Object.freeze({
  /** GET /iam/me has not answered yet (or the person is signed out). */
  LOADING: 'loading',
  /** GET /iam/me failed and there is no earlier answer. */
  ERROR: 'error',
  /** Signed in, but with no grants in any store. */
  NONE: 'none',
  /** Several stores and none chosen yet. */
  CHOOSE: 'choose',
  READY: 'ready',
});

/**
 * @param {{ stores: { storeId: string }[] | null, preferred: string | null }} input
 *   `stores` from GET /iam/me (null while unknown); `preferred` is the store remembered in this browser.
 * @returns {{ status: string, storeId: string | null, stalePreference: boolean }}
 *   A remembered store missing from the list is never used (`stalePreference`): it may belong to another person
 *   who used this browser, or its grant was revoked. One store is chosen automatically. There is no server-side
 *   default store (ADR-038 D2), so several stores without a valid remembered one ask the person.
 */
export function resolveCurrentStore({ stores, preferred }) {
  if (!stores) return { status: StoreStatus.LOADING, storeId: null, stalePreference: false };
  const ids = stores.map((s) => s.storeId);
  const stalePreference = Boolean(preferred) && !ids.includes(preferred);
  if (ids.length === 0) return { status: StoreStatus.NONE, storeId: null, stalePreference };
  if (preferred && !stalePreference) return { status: StoreStatus.READY, storeId: preferred, stalePreference };
  if (ids.length === 1) return { status: StoreStatus.READY, storeId: ids[0], stalePreference };
  return { status: StoreStatus.CHOOSE, storeId: null, stalePreference };
}
