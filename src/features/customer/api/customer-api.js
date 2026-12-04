// Staff customer reads (TASK-010). Contract: mnd-store-api modules/customer CustomerStaffController and StaffCustomer*
// DTOs (backend E06-T12, approved 2026-11-21). Every route needs `customer.read` in the path store; API keys get 403.
// The store's customer field policy decides every field beyond the base set, and the backend masks contact fields
// for callers without `customer.contact.read`. There are no customer writes yet (`customer.manage` does not exist).

const customers = (storeId) => `/stores/${encodeURIComponent(storeId)}/customers`;

/**
 * The list puts pagination INSIDE `data` ({ data: [...], total, page, limit }), like orders, instead of the envelope
 * `meta`; normalize to { rows, total, page, limit }.
 */
function page(result) {
  const body = result.data ?? {};
  return { rows: body.data ?? [], total: body.total ?? 0, page: body.page ?? 0, limit: body.limit ?? 20 };
}

/**
 * The store's related customers (an order in the store, or an active membership in one of its groups), newest
 * first. `q` (2–100 characters) is an exact customer ID or a name/company prefix, and an exact email only when the
 * policy shows email and the caller has `customer.contact.read`. `groupId` must be a group of this store (404).
 * @param {{ q?: string, groupId?: string, relation?: 'order'|'group', hasAccount?: boolean, createdFrom?: string,
 *   createdTo?: string, page?: number, limit?: number }} params
 */
export async function listCustomers(client, storeId, params = {}, signal) {
  const { q, groupId, relation, hasAccount, createdFrom, createdTo, page: pageIndex = 0, limit = 20 } = params;
  const query = {
    q: q || undefined,
    groupId: groupId || undefined,
    relation: relation || undefined,
    hasAccount: typeof hasAccount === 'boolean' ? hasAccount : undefined,
    createdFrom: createdFrom || undefined,
    createdTo: createdTo || undefined,
    page: pageIndex,
    limit,
  };
  return page(await client.get(customers(storeId), { query, signal }));
}

/**
 * One customer: base fields, groups in this store, order relation times, then the fields `policy` allows (null when
 * not allowed), `contactMasked`, and `policy`. 404 for a missing, deleted or unrelated customer.
 */
export async function getCustomer(client, storeId, customerId, signal) {
  const { data } = await client.get(`${customers(storeId)}/${encodeURIComponent(customerId)}`, { signal });
  return data;
}

/**
 * `GET /stores/{storeId}/customers/{customerId}/contact-phones` (backend E06-T09, user decision S7): the customer's
 * emergency and notification phones for staff. Needs `customer.read` plus a tie between the customer and the store
 * (403 without the code, 404 without the tie or for a deleted customer). The numbers are ALWAYS masked
 * (`+84 *** *** 123`), even with `customer.contact.read`. Items: { id, customerId, contactType: EMERGENCY | NOTIFICATION,
 * name, relationship, phone (masked), primary, unverified, phoneVerificationId, phoneVerifiedAt }, up to 2 per type.
 */
export async function listContactPhones(client, storeId, customerId, signal) {
  const { data } = await client.get(`${customers(storeId)}/${encodeURIComponent(customerId)}/contact-phones`, { signal });
  return data ?? [];
}
