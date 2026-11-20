// GET /iam/me (backend E02-T17, ADR-038 D10): the caller's identity summary and effective permissions.
// It is a hint for rendering only. The backend checks every request, so a permission change applies there at once,
// and the app refetches this after any 403 (see `invalidateIdentityOnForbidden`) and with each new session.
import { currentIdentityKey } from './identity-keys.js';

export const CURRENT_IDENTITY_PATH = '/iam/me';

/**
 * @returns {Promise<{
 *   authIdentityId: string, userId: string|null, email: string|null, phoneVerified: boolean, mfaEnabled: boolean,
 *   platformPermissions: string[], stores: { storeId: string, permissions: string[] }[]
 * }>}
 *   `platformPermissions` is always empty without MFA (ADR-036 D6). `stores` lists every store with active grants,
 *   sorted by ID, without checking that the store still exists (backend E02-T17 OD1 and finding F1).
 */
export async function fetchCurrentIdentity(client, { signal } = {}) {
  const { data } = await client.get(CURRENT_IDENTITY_PATH, { signal });
  return data;
}

/** Maps a /iam/me response into the grants that route guards evaluate. */
export function toGrants(me) {
  return {
    known: true,
    platform: new Set(me?.platformPermissions ?? []),
    stores: new Map((me?.stores ?? []).map((s) => [s.storeId, new Set(s.permissions ?? [])])),
  };
}

/**
 * HTTP client `onForbidden` handler: a 403 may mean the caller's grants changed since /iam/me was read, so the
 * identity is refetched. A step-up challenge is not a permission change, and a 403 from /iam/me itself is not
 * retried (it would loop).
 * @param {import('@tanstack/react-query').QueryClient} queryClient
 */
export function invalidateIdentityOnForbidden(queryClient) {
  return (error, { path } = {}) => {
    if (error?.isStepUpRequired || path === CURRENT_IDENTITY_PATH) return;
    queryClient.invalidateQueries({ queryKey: currentIdentityKey() });
  };
}
