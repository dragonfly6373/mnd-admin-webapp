// Members of a store from its roles (TASK-047, store E02-T37): `GET /iam/stores/{storeId}/roles` carries
// `holderUserIds` (user ids only, sorted) on every role. A member is a user id; the member's roles are the roles whose
// holders contain it. There is no name, email or phone (user decision 2026-12-04).

/** True when the answer carries holders at all (an older backend sends none). */
export function hasHolders(roles) {
  return roles.length > 0 && roles.every((r) => Array.isArray(r.holderUserIds));
}

/** `[ { userId, roles: [ { id, code, name } ] } ]` sorted by user id; each member's roles keep the role order. */
export function groupMembers(roles) {
  const byUser = new Map();
  for (const role of roles) {
    for (const userId of role.holderUserIds ?? []) {
      if (!byUser.has(userId)) byUser.set(userId, []);
      const list = byUser.get(userId);
      if (!list.some((r) => r.id === role.id)) list.push({ id: role.id, code: role.code, name: role.name });
    }
  }
  return [...byUser.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([userId, memberRoles]) => ({ userId, roles: memberRoles }));
}
