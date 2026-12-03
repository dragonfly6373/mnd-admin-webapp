// Platform roles (TASK-032). Contract: mnd-store-api `PlatformRoleController` (backend E02-T15, ADR-036) and the same routes
// in mnd-iam-api `PlatformRoleController` (checked 2026-12-03: same paths, same view shapes; IAM answers 201 for a grant,
// store 200: the client accepts both). After the IAM cutover the gateway routes `/api/system/iam/**` to mnd-iam-api
// (user decision 2026-12-03, decision 25), so the app keeps one base URL.
// - Listing needs `platform.roles.grant`; grant and revoke need it too, a role whose permissions the caller holds, a fresh
//   PLATFORM_ROLE_CHANGE step-up proof (`X-Step-Up-Token`, target `<roleId>:<userId>`), and a revoke may not remove the last
//   active holder of `platform.roles.manage` (409). Every platform code is empty without MFA.
const segment = encodeURIComponent;
const BASE = '/system/iam/platform-roles';

/**
 * `GET /system/iam/platform-roles` -> `[PlatformRoleView]`:
 * `{ id, code, name, description, permissions: [code] (sorted), holderUserIds: [id] (sorted) }`. IDs only: never names or emails.
 */
export async function listPlatformRoles(client, signal) {
  const { data } = await client.get(BASE, { signal });
  return data ?? [];
}

/**
 * `POST …/{roleId}/assignments` body `{ userId }` -> `{ roleId, roleCode, userId }`. Replaying a grant that already applied
 * changes nothing and consumes no proof. 404 unknown role or a user that is not an active staff identity, 403 a role whose
 * permissions the caller does not hold, 400 a blank user ID.
 */
export async function grantPlatformRole(client, roleId, userId, { headers } = {}) {
  const { data } = await client.post(`${BASE}/${segment(roleId)}/assignments`, { userId }, { headers });
  return data;
}

/** `DELETE …/{roleId}/assignments/{userId}` -> 204. 404 when the user does not hold the role, 409 for the last manager. */
export async function revokePlatformRole(client, roleId, userId, { headers } = {}) {
  await client.delete(`${BASE}/${segment(roleId)}/assignments/${segment(userId)}`, { headers });
}

// Slice c (TASK-032), mnd-iam-api ONLY (IAM run 14, E02-T07): reachable at `/api/system/iam/**` after the cutover; before it
// store-api answers 404. The screens call these only when `iamRoutesLive()` (VITE_IAM_ROUTES_LIVE) is on.

/** `GET /system/iam/platform-permissions` -> `[{ code, description }]`, the whole catalog (22 codes). */
export async function listPlatformPermissions(client, signal) {
  const { data } = await client.get('/system/iam/platform-permissions', { signal });
  return data ?? [];
}

/**
 * `POST …/{roleId}/permissions` body `{ permission }` + step-up (PLATFORM_ROLE_CHANGE, target `<roleId>:<code>`) -> 201 with the
 * role. Replay: 201, nothing changes. 400 not in the catalog, 404 role, 403 caller lacks `platform.roles.manage` or the
 * permission itself, 409 `lastManager`.
 */
export async function addPlatformRolePermission(client, roleId, permission, { headers } = {}) {
  const { data } = await client.post(`${BASE}/${segment(roleId)}/permissions`, { permission }, { headers });
  return data;
}

/** `DELETE …/{roleId}/permissions/{code}` -> 204. 404 `permissionNotOnRole`, 409 `templatePermission` or `lastManager`. */
export async function removePlatformRolePermission(client, roleId, permission, { headers } = {}) {
  await client.delete(`${BASE}/${segment(roleId)}/permissions/${segment(permission)}`, { headers });
}

/**
 * `GET …/audit?roleId=&userId=&page=&limit=` -> `{ data: [{ at, action, roleId, roleCode, userId?, permission?, actorUserId }],
 * meta: { total, page, limit } }`, newest first, page from 0, limit 1..200 (default 50). Normalized to `{ rows, total, page, limit }`.
 */
export async function listPlatformRoleAudit(client, { page = 0, limit = 50, roleId, userId } = {}, signal) {
  const query = { page, limit };
  if (roleId) query.roleId = roleId;
  if (userId) query.userId = userId;
  const { data, meta } = await client.get(`${BASE}/audit`, { query, signal });
  const rows = data ?? [];
  return { rows, total: meta?.total ?? rows.length, page: meta?.page ?? page, limit: meta?.limit ?? limit };
}
