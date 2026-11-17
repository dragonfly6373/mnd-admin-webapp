// ⚠ PROVISIONAL (TASK-005 decision D1). The caller's stores and permissions should come from GET /iam/me, which
// does NOT exist yet: see .rules/backend-api/input/ADMIN-REQ-2026-11-17-current-identity-permissions.md.
// Until the backend accepts and documents it, this adapter makes NO request and reports grants as unknown.
// Guards then check only that the user is signed in, and the backend's 403s drive access-denied states.
// When /iam/me lands, replace `loadGrants` with the real call and map its response with `toGrants`.
import { UNKNOWN_GRANTS } from '../utils/access.js';

export const PERMISSIONS_SOURCE_PROVISIONAL = true;

/**
 * The real version will be `loadGrants(client, { signal })` calling GET /iam/me.
 * @returns {Promise<typeof UNKNOWN_GRANTS>}
 */
export async function loadGrants() {
  return UNKNOWN_GRANTS;
}

/** Maps the requested /iam/me shape (see the ADMIN-REQ) into grants. Ready for when the endpoint exists. */
export function toGrants(me) {
  return {
    known: true,
    platform: new Set(me?.platformPermissions ?? []),
    stores: new Map((me?.stores ?? []).map((s) => [s.storeId, new Set(s.permissions ?? [])])),
  };
}
