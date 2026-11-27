// Staff fulfillment and shipping reads (TASK-011). Contract: mnd-store-api modules/oms FulfillmentStaffController,
// ShippingOptionStaffController, FulfillmentResponse and StaffShipping* DTOs (backend E09-T06, approved 2026-11-27,
// `e76fe86`; OMS SAD §16). Human sessions only; API keys get 403.
//
// Permissions in the path store: reads need any of fulfillment.warehouse / .risk_clearance / .self_delivery (a holder
// of only self_delivery sees only SELF_DELIVERY fulfillments); plan, pack and cancel need warehouse; ship and deliver
// need self_delivery for SELF_DELIVERY and warehouse otherwise; risk clearance needs risk_clearance; the shipping
// reads need warehouse. A fulfillment of another store is 404.

const store = (storeId) => `/stores/${encodeURIComponent(storeId)}`;
const fulfillmentPath = (storeId, id) => `${store(storeId)}/fulfillments/${encodeURIComponent(id)}`;

/** The lists put pagination inside `data` ({ data, total, page, limit }); normalize to { rows, total, page, limit }. */
function page(result) {
  const body = result.data ?? {};
  return { rows: body.data ?? [], total: body.total ?? 0, page: body.page ?? 0, limit: body.limit ?? 20 };
}

/** The backend's largest page (`limit` @Max(100)). */
export const MAX_LIMIT = 100;

/**
 * `GET /stores/{storeId}/fulfillments`. Filters are exact; `status` takes one value
 * (PLANNED | PACKED | SHIPPED | DELIVERED | CANCELED | AWAITING_RISK_CLEARANCE).
 */
export async function listFulfillments(client, storeId, params = {}, signal) {
  const { orderId, locationId, providerId, status, page: pageIndex = 0, limit = 20 } = params;
  const query = {
    orderId: orderId || undefined,
    locationId: locationId || undefined,
    providerId: providerId || undefined,
    status: status || undefined,
    page: pageIndex,
    limit,
  };
  return page(await client.get(`${store(storeId)}/fulfillments`, { query, signal }));
}

/**
 * `GET /stores/{storeId}/fulfillments/{id}`: `{ id, orderId, storeId, locationId, providerId, shippingOptionId,
 * status, packedAt, shippedAt, deliveredAt, canceledAt, items: [{ id, lineItemId, title, sku, barcode, quantity }] }`.
 */
export async function getFulfillment(client, storeId, fulfillmentId, signal) {
  const { data } = await client.get(fulfillmentPath(storeId, fulfillmentId), { signal });
  return data;
}

/**
 * `POST /stores/{storeId}/orders/{orderId}/fulfillments` → 201 FulfillmentResponse. The same `Idempotency-Key` and
 * body replay the same fulfillment; another body under the key is 409. Body:
 * `{ locationId, providerId, shippingOptionId?, items: [{ orderItemId, quantity }] }`, quantities as decimal strings.
 */
export async function planFulfillment(client, storeId, orderId, body, idempotencyKey) {
  const { data } = await client.post(`${store(storeId)}/orders/${encodeURIComponent(orderId)}/fulfillments`, body, {
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  return data;
}

/** The transitions without a body. Each replay returns the current state and never moves stock twice. */
export const TRANSITIONS = Object.freeze(['pack', 'ship', 'deliver', 'cancel']);

/** `POST …/fulfillments/{id}/{pack|ship|deliver|cancel}` → FulfillmentResponse. */
export async function transitionFulfillment(client, storeId, fulfillmentId, action) {
  if (!TRANSITIONS.includes(action)) throw new Error(`Unknown fulfillment transition: ${action}`);
  const { data } = await client.post(`${fulfillmentPath(storeId, fulfillmentId)}/${action}`);
  return data;
}

/** `POST …/fulfillments/{id}/risk-clearance` `{ reason }` (1–1000 characters). 409 when nothing is held. */
export async function clearRiskHold(client, storeId, fulfillmentId, reason) {
  const { data } = await client.post(`${fulfillmentPath(storeId, fulfillmentId)}/risk-clearance`, { reason });
  return data;
}

/**
 * `GET /stores/{storeId}/shipping-options` (read only, OP1 = A), in ID order:
 * `{ id, name, priceType, serviceZoneId, shippingProfileId, providerId, carrierId, typeCode, typeLabel,
 *    defaultProfilePriority }`. `providerId` may be null.
 */
export async function listShippingOptions(client, storeId, params = {}, signal) {
  const { serviceZoneId, shippingProfileId, providerId, page: pageIndex = 0, limit = 20 } = params;
  const query = {
    serviceZoneId: serviceZoneId || undefined,
    shippingProfileId: shippingProfileId || undefined,
    providerId: providerId || undefined,
    page: pageIndex,
    limit,
  };
  return page(await client.get(`${store(storeId)}/shipping-options`, { query, signal }));
}

/** `GET /stores/{storeId}/shipping-profiles`: `{ id, name, type }`. */
export async function listShippingProfiles(client, storeId, params = {}, signal) {
  const { page: pageIndex = 0, limit = 20 } = params;
  return page(await client.get(`${store(storeId)}/shipping-profiles`, { query: { page: pageIndex, limit }, signal }));
}

/** Pages read at most when looking options up by ID (there is no by-ID route). */
export const OPTION_LOOKUP_PAGES = 5;

/**
 * Shipping options by ID, for the planner: the list has no ID filter or by-ID route, so read pages of 100 until every
 * wanted ID is found or the list ends (at most OPTION_LOOKUP_PAGES pages). Returns a Map id → option; IDs not found
 * are missing from it.
 */
export async function findShippingOptions(client, storeId, ids, signal) {
  const wanted = new Set(ids);
  const found = new Map();
  for (let pageIndex = 0; pageIndex < OPTION_LOOKUP_PAGES && found.size < wanted.size; pageIndex += 1) {
    const result = await listShippingOptions(client, storeId, { page: pageIndex, limit: MAX_LIMIT }, signal);
    for (const option of result.rows) if (wanted.has(option.id)) found.set(option.id, option);
    if ((pageIndex + 1) * MAX_LIMIT >= result.total || result.rows.length === 0) break;
  }
  return found;
}
