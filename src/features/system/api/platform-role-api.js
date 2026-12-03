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
