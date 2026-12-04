// Staff fulfillment and shipping reads (TASK-011). Contract: mnd-store-api modules/oms FulfillmentStaffController,
// ShippingOptionStaffController, StockLocationStaffController, FulfillmentResponse and StaffShipping* DTOs (backend
// E09-T06, approved 2026-11-27, `e76fe86`; E09-T08 handoff, approved 2026-11-27; E09-T11 provider reads, approved
// 2026-12-01, `acd3cb8`; OMS SAD §13, §16). Human sessions only; API keys get 403.
//
// Permissions in the path store: reads need any of fulfillment.warehouse / .risk_clearance / .self_delivery (a holder
// of only self_delivery sees only SELF_DELIVERY fulfillments); plan, pack and cancel need warehouse; ship and deliver
// need self_delivery for SELF_DELIVERY and warehouse otherwise; the handoff needs self_delivery; risk clearance needs
// risk_clearance; the shipping reads and a location's providers need warehouse. A fulfillment of another store is 404.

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

/**
 * The transitions without a body. Each replay returns the current state and never moves stock twice. `handoff`
 * (E09-T08) ships and delivers a packed pickup (a SELF_DELIVERY fulfillment with no address) in one step; any other
 * fulfillment is a 409. `deliver` and `handoff` on SELF_DELIVERY capture a COD payment once the order has nothing left
 * to deliver; when Payment refuses, nothing is recorded and the answer is a 409.
 */
export const TRANSITIONS = Object.freeze(['pack', 'ship', 'deliver', 'handoff', 'cancel']);

/**
 * `POST …/fulfillments/{id}/{pack|ship|deliver|handoff|cancel}` → FulfillmentResponse. `ifMatch` (the Warehouse area,
 * backend ADR-102 D7, TASK-057): the weak ETag of the version the person saw; a stale one is `409` reason
 * `staleFulfillmentVersion` and nothing is changed. Without it the transition rules alone decide.
 */
export async function transitionFulfillment(client, storeId, fulfillmentId, action, { ifMatch } = {}) {
  if (!TRANSITIONS.includes(action)) throw new Error(`Unknown fulfillment transition: ${action}`);
  const path = `${fulfillmentPath(storeId, fulfillmentId)}/${action}`;
  const { data } = ifMatch ? await client.post(path, undefined, { headers: { 'If-Match': ifMatch } }) : await client.post(path);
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

/**
 * `GET /stores/{storeId}/stock-locations/{locationId}/fulfillment-providers` (E09-T11 D1): the providers a plan from
 * this location accepts, `[{ id, isSelfDelivery }]` in ID order, not paged. Disabled providers are never listed; a
 * location with none is `[]`. There is no provider name. Needs warehouse; an unknown location is 404.
 */
export async function listLocationProviders(client, storeId, locationId, signal) {
  const { data } = await client.get(`${store(storeId)}/stock-locations/${encodeURIComponent(locationId)}/fulfillment-providers`, { signal });
  return data ?? [];
}
