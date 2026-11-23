// Store customer groups (TASK-010). Contract: mnd-store-api modules/customer CustomerGroupController,
// CustomerGroupSummary, CustomerGroupCreateRequest, CustomerGroupMemberView (backend E06-T07). Every route needs
// `customer.groups.manage` in the group's store (CustomerAuthorizationService.requireGroupAdministrator).
// Errors: 400 for a missing store ID, a blank or >255-character name or an invalid ID; 404 "Customer group was not
// found" / "Customer was not found"; 409 when an active group in the store already uses the name.

const GROUPS = '/customer-groups';
const members = (groupId) => `${GROUPS}/${encodeURIComponent(groupId)}/customers`;

/** The store's active groups, by name: [{ id, storeId, name, createdBy, metadata, createdAt }]. Not paged. */
export async function listGroups(client, storeId, signal) {
  const { data } = await client.get(GROUPS, { query: { storeId }, signal });
  return data ?? [];
}

/** 201 with the new group's summary. `metadata` (JSON) is not offered by the admin UI. */
export async function createGroup(client, { storeId, name }) {
  const { data } = await client.post(GROUPS, { storeId, name });
  return data;
}

/**
 * The group's active members whose customer is not deleted, ordered by customer ID:
 * [{ membershipId, customerId, groupId, groupName }]. IDs only, not paged.
 */
export async function listGroupMembers(client, groupId, signal) {
  const { data } = await client.get(members(groupId), { signal });
  return data ?? [];
}

/**
 * Adds any active customer (not only those already related to the store). Idempotent: an existing membership is
 * returned unchanged with 200. Resolves to { membershipId, customerId, groupId, groupName }.
 */
export async function addGroupMember(client, groupId, customerId) {
  const { data } = await client.put(`${members(groupId)}/${encodeURIComponent(customerId)}`);
  return data;
}

/** 204. Idempotent: removing a customer who is not a member also succeeds. */
export async function removeGroupMember(client, groupId, customerId) {
  await client.delete(`${members(groupId)}/${encodeURIComponent(customerId)}`);
}
