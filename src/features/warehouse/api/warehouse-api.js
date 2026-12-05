// Warehouse operations endpoints (TASK-056 and later; backend E12, ADR-102). Contract: the store's
// `STORE-ANSWER-2026-12-04-e12-warehouse-contracts` (`/mnd-store-api/.rules/adr/102-warehouse-operations-contracts.md`).
// Human sessions only. Refusals carry a stable `errors[].reason`: branch on it, never on the message. A location outside
// the caller's scope is `404` (never `403`); a scoped caller who lists without `locationId` gets `400 locationRequired`.

import { weakEtag } from '@common/api/etag.js';

const store = (storeId) => `/stores/${encodeURIComponent(storeId)}`;

/**
 * `GET /stores/{s}/warehouse/locations`: the locations the caller may work at (all of them when unrestricted):
 * `[ { id, name, restricted } ]`. Needs `inventory.read`, `fulfillment.warehouse` or `fulfillment.self_delivery`. Call it
 * first and use its ids as `locationId` everywhere.
 */
export async function listWarehouseLocations(client, storeId, signal) {
  const { data } = await client.get(`${store(storeId)}/warehouse/locations`, { signal });
  return data ?? [];
}

// --- Pick workflow (TASK-057, backend E12-T03-A) -------------------------------------------------------------------
const conditional = (version) => (version ? { headers: { 'If-None-Match': weakEtag(version) } } : {});

/**
 * `GET …/warehouse/pick-list?locationId=&page=&limit=` (0-based page): PLANNED fulfillments (not canceled, not on risk
 * hold), newest first. The page object sits in `data`: `{ data: [view], total, page, limit, version }`, where `view` is
 * `{ fulfillment, picks: [{ itemId, lineItemId, quantity, pickedQuantity, revision }], pickComplete, version }`.
 * With the `version` of the copy already on screen the read is conditional: `{ notModified: true }` (304) means keep it.
 */
export async function listPickList(client, storeId, { locationId, page = 0, limit = 20 } = {}, { version, signal } = {}) {
  const result = await client.get(`${store(storeId)}/warehouse/pick-list`, { query: { locationId: locationId || undefined, page, limit }, signal, ...conditional(version) });
  if (result.notModified) return { notModified: true };
  const body = result.data ?? {};
  return { rows: body.data ?? [], total: body.total ?? 0, page: body.page ?? 0, limit: body.limit ?? limit, version: body.version ?? null };
}

/** `GET …/warehouse/fulfillments/{id}`: one view (see above), conditional on the `version` already on screen. */
export async function getWarehouseFulfillment(client, storeId, fulfillmentId, { version, signal } = {}) {
  const result = await client.get(`${store(storeId)}/warehouse/fulfillments/${encodeURIComponent(fulfillmentId)}`, { signal, ...conditional(version) });
  return result.notModified ? { notModified: true } : result.data;
}

/**
 * `PUT …/warehouse/fulfillments/{id}/items/{itemId}/pick` `{ pickedQuantity, expectedPickedQuantity? }` (decimal strings).
 * The quantity is ABSOLUTE, so sending it twice is harmless. `version` goes as `If-Match`. Returns the updated view.
 * Refusals (`errors[].reason`): 400 `pickedExceedsQuantity`; 409 `stalePickedQuantity`, `fulfillmentNotPickable`,
 * `staleFulfillmentVersion`; 404 unknown item or outside the location scope; 403 without `fulfillment.warehouse`.
 */
export async function putPick(client, storeId, fulfillmentId, itemId, body, version) {
  const { data } = await client.put(
    `${store(storeId)}/warehouse/fulfillments/${encodeURIComponent(fulfillmentId)}/items/${encodeURIComponent(itemId)}/pick`,
    body,
    version ? { headers: { 'If-Match': weakEtag(version) } } : undefined,
  );
  return data;
}

// --- Staff location scope (TASK-058, backend E12-T01/T02 D2) -------------------------------------------------------
const scopePath = (storeId, identityId) => `${store(storeId)}/warehouse/staff/${encodeURIComponent(identityId)}/locations`;

/**
 * `GET …/warehouse/staff/{identityId}/locations` (`store.roles.manage`): `{ storeId, identityId, restricted, locationIds }`.
 * An identity with no scope row is unrestricted (`restricted: false`). `identityId` is the IAM identity id, the same id
 * the Team screen shows as a member (`holderUserIds`; CONFIRMED, ADR-102 D7, user decision 2026-12-04).
 */
export async function getStaffScope(client, storeId, identityId, signal) {
  const { data } = await client.get(scopePath(storeId, identityId), { signal });
  return data;
}

/**
 * `PUT …/warehouse/staff/{identityId}/locations` `{ locationIds }` replaces the set; `[]` clears the restriction. A
 * replace-all `PUT` is retry-safe: the same body twice leaves the same state. Guarded by step-up (store run 57, user
 * decision 2026-12-05): purpose `STORE_SETTINGS_CHANGE`, `targetRef` = the store id; the proof goes in `options.headers`.
 */
export async function putStaffScope(client, storeId, identityId, locationIds, options = {}) {
  const { data } = await client.put(scopePath(storeId, identityId), { locationIds }, options);
  return data;
}
