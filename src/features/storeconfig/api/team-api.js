// The store's Team, read slice (TASK-047 slice 1; backend ADR-028, `StoreRoleController`, `StoreRoleService#listRoles`).
// `GET /iam/stores/{storeId}/roles` (`store.roles.manage` or `store.roles.grant` in the store; IAM-authenticated human
// session, an API key is `403`) -> `[ { id, storeId, code, name, description, permissions: [code, …], holderUserIds: [userId, …] } ]`,
// sorted by code, permission codes sorted. `holderUserIds` (store E02-T37, answer to `ADMIN-REQ-2026-12-04-store-role-holders`)
// holds user ids only, sorted, `[]` when none; not paged. The path is the same before and after the IAM cutover (decision 25).

export async function listStoreRoles(client, storeId, signal) {
  const { data } = await client.get(`/iam/stores/${encodeURIComponent(storeId)}/roles`, { signal });
  return data ?? [];
}
