// Staff order reads (TASK-011). Contract: mnd-store-api modules/oms OrderStaffController and StaffOrder* DTOs
// (backend E08-T06-A, approved 2026-11-20). Every read needs `order.read` in the path store; API keys get 403.
// The one order write is cancel-uncollected (backend E08-T15, OrderCancellationStaffController, `order.manage`).
// Returns and claims follow backend E08-T04.

const order = (storeId, orderId) => `/stores/${encodeURIComponent(storeId)}/orders/${encodeURIComponent(orderId)}`;

/**
 * The list puts pagination INSIDE `data` ({ data: [...], total, page, limit }), like the feedback lists, instead of
 * the envelope `meta`; normalize to { rows, total, page, limit }.
 */
function page(result) {
  const body = result.data ?? {};
  return { rows: body.data ?? [], total: body.total ?? 0, page: body.page ?? 0, limit: body.limit ?? 20 };
}

/**
 * Newest first. `status` and `fulfillmentStatus` may be one value or several; `createdFrom` is inclusive and
 * `createdTo` exclusive (ISO instants); `q` matches the order ID, display ID or custom display ID exactly, and the
 * email only for `customer.contact.read` holders.
 * @param {{ status?: string|string[], fulfillmentStatus?: string|string[], createdFrom?: string, createdTo?: string,
 *   salesChannelId?: string, customerId?: string, q?: string, page?: number, limit?: number }} params
 */
export async function listOrders(client, storeId, params = {}, signal) {
  const { status, fulfillmentStatus, createdFrom, createdTo, salesChannelId, customerId, q, page: pageIndex = 0, limit = 20 } = params;
  const query = {
    status: status || undefined,
    fulfillmentStatus: fulfillmentStatus || undefined,
    createdFrom: createdFrom || undefined,
    createdTo: createdTo || undefined,
    salesChannelId: salesChannelId || undefined,
    customerId: customerId || undefined,
    q: q || undefined,
    page: pageIndex,
    limit,
  };
  return page(await client.get(`/stores/${encodeURIComponent(storeId)}/orders`, { query, signal }));
}

/** Detail; `contactMasked` tells whether the email and address contact fields are masked (OD3-C). */
export async function getOrder(client, storeId, orderId, signal) {
  const { data } = await client.get(order(storeId, orderId), { signal });
  return data;
}

/** Change history, oldest first, not paged: { orderId, storeId, changes: [...] }. */
export async function getOrderChanges(client, storeId, orderId, signal) {
  const { data } = await client.get(`${order(storeId, orderId)}/changes`, { signal });
  return data;
}

/**
 * `POST …/cancel-uncollected` (backend E08-T15, OMS SAD §13): cancels an order whose `cod` or `vietqr_direct` payment
 * is still uncollected, with its unshipped fulfillments, reservations and collection. `reason` (at most 500 characters)
 * becomes the change's internal note; the body is left out without one. Resolves to the staff order detail. A replay
 * on a canceled order returns it again, so a retry after no answer is safe without a key.
 */
export async function cancelUncollected(client, storeId, orderId, reason) {
  const { data } = await client.post(`${order(storeId, orderId)}/cancel-uncollected`, reason ? { reason } : undefined);
  return data;
}
