// Warehouse operations endpoints (TASK-056 and later; backend E12, ADR-102). Contract: the store's
// `STORE-ANSWER-2026-12-04-e12-warehouse-contracts` (`/mnd-store-api/.rules/adr/102-warehouse-operations-contracts.md`).
// Human sessions only. Refusals carry a stable `errors[].reason`: branch on it, never on the message. A location outside
// the caller's scope is `404` (never `403`); a scoped caller who lists without `locationId` gets `400 locationRequired`.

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
