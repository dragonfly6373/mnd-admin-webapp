// Staff inventory and stock-location endpoints (TASK-007). Contract: mnd-store-api catalog `InventoryStaffController`
// and oms `StockLocationStaffController` with their `Staff*` DTOs at d2e6085 (backend E04-T09, catalog SAD §3.5, oms
// SAD §11). Inventory is shared by every store, except reservations, which are the path store's own. Reads need
// `inventory.read` (or `platform.inventory.read`), writes `inventory.manage` (or `platform.inventory.manage`); no
// step-up. Quantities are exact decimals: they are sent as strings, which the backend reads as BigDecimal.
import { storePath, toPage } from './catalog-api.js';

const segment = encodeURIComponent;
const clean = (query) => Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== ''));
const itemPath = (storeId, itemId) => `${storePath(storeId)}/inventory-items/${segment(itemId)}`;
const levelPath = (storeId, itemId, locationId) => `${itemPath(storeId, itemId)}/levels/${segment(locationId)}`;

/** Pickers offer the first page of locations (the backend's largest page). */
export const MAX_LOCATION_CHOICES = 100;

/** Adjustment reasons (backend `InventoryAdjustmentReason`); `other` needs a note. */
export const ADJUSTMENT_REASONS = Object.freeze(['received', 'count_correction', 'damaged', 'lost', 'returned', 'other']);
/** Reservation statuses accepted by the list filter (sent lowercase; returned uppercase). */
export const RESERVATION_STATUSES = Object.freeze(['active', 'released', 'consumed', 'expired']);

/**
 * `GET /inventory-items` by SKU. Rows: `{ id, sku, title, thumbnail, requiresShipping, unitOfMeasure, createdAt,
 * updatedAt }` (no quantities). `locationId` keeps items with a level there (an unknown location is `400`).
 */
export async function listInventoryItems(client, storeId, params = {}, signal) {
  return toPage(await client.get(`${storePath(storeId)}/inventory-items`, { query: clean({ page: 0, limit: 20, ...params }), signal }));
}

/**
 * `GET /inventory-items/{id}`: `{ id, sku, title, description, thumbnail, requiresShipping, unitOfMeasure,
 * originCountry, hsCode, midCode, material, weight, length, height, width, levels: [level],
 * variants: [{ variantId, productId, requiredQuantity }], createdAt, updatedAt }`. Overdue holds are released first.
 */
export async function fetchInventoryItem(client, storeId, itemId, signal) {
  const { data } = await client.get(itemPath(storeId, itemId), { signal });
  return data;
}

/**
 * `POST /inventory-items`: every field optional; `409` for a SKU a live item uses. Returns the detail. With
 * `variant: { productId, variantId, requiredQuantity }` the item is created already linked to that variant, in one
 * transaction under the product's owner rule (backend E04-T12 Q1): it then belongs to the product's owner, which is how
 * a market stall creates an item. Without it the item is shared, which a stall cannot create (`403`).
 */
export async function createInventoryItem(client, storeId, body) {
  const { data } = await client.post(`${storePath(storeId)}/inventory-items`, body);
  return data;
}

export async function updateInventoryItem(client, storeId, itemId, body) {
  const { data } = await client.patch(itemPath(storeId, itemId), body);
  return data;
}

/** Soft-deletes the item, its levels and variant links; `409` while it has an active reservation. */
export async function deleteInventoryItem(client, storeId, itemId) {
  await client.delete(itemPath(storeId, itemId));
}

/**
 * `GET /inventory-levels` with `locationId` and/or `inventoryItemId` (one is required). Rows: `{ id, inventoryItemId,
 * sku, title, locationId, stockedQuantity, reservedQuantity, incomingQuantity, availableQuantity, overcommitted, … }`.
 */
export async function listInventoryLevels(client, storeId, params = {}, signal) {
  return toPage(await client.get(`${storePath(storeId)}/inventory-levels`, { query: clean({ page: 0, limit: 20, ...params }), signal }));
}

/** `POST /inventory-items/{id}/levels` `{ locationId, stockedQuantity?, incomingQuantity? }`; `409` if it exists. */
export async function createInventoryLevel(client, storeId, itemId, body) {
  const { data } = await client.post(`${itemPath(storeId, itemId)}/levels`, body);
  return data;
}

/** `PATCH …/levels/{locationId}` `{ incomingQuantity }` (the only changeable field). */
export async function updateInventoryLevel(client, storeId, itemId, locationId, body) {
  const { data } = await client.patch(levelPath(storeId, itemId, locationId), body);
  return data;
}

/**
 * `POST …/levels/{locationId}/adjustments` `{ quantity (signed, non-zero), reason, note?, expectedStockedQuantity? }`.
 * Returns `{ adjustment, level }`; `level.overcommitted` is true when stock fell below what is reserved.
 * `409` when `expectedStockedQuantity` no longer matches; `400` when the result would be below zero.
 * `idempotencyKey` (backend ADR-102, 1 to 255 characters): the same key replays the FIRST adjustment (`200`, nothing
 * written); the same key for another item or location is `409` reason `idempotencyKeyReused`. Make a new key for each
 * deliberate adjustment and reuse it only to retry the same request (`createIntentKeys`).
 */
export async function adjustStock(client, storeId, itemId, locationId, body, idempotencyKey) {
  const headers = idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined;
  const { data } = await client.post(`${levelPath(storeId, itemId, locationId)}/adjustments`, body, { headers });
  return data;
}

/**
 * `GET …/adjustments`, newest first. Rows: `{ id, inventoryItemId, locationId, quantity, stockedBefore, stockedAfter,
 * reason, note, actorId, storeId, createdAt }`.
 */
export async function listAdjustments(client, storeId, itemId, locationId, params = {}, signal) {
  return toPage(await client.get(`${levelPath(storeId, itemId, locationId)}/adjustments`, { query: clean({ page: 0, limit: 20, ...params }), signal }));
}

/**
 * `GET /reservations`: the path store's only, newest first. Rows: `{ id, inventoryItemId, locationId, lineItemId,
 * quantity, status: 'ACTIVE'|'RELEASED'|'CONSUMED'|'EXPIRED', expiresAt, overdue, allowBackorder, … }`.
 */
export async function listReservations(client, storeId, params = {}, signal) {
  return toPage(await client.get(`${storePath(storeId)}/reservations`, { query: clean({ page: 0, limit: 20, ...params }), signal }));
}

/**
 * `GET /products/{p}/variants/{v}/inventory-items` (backend E04-T10): the variant's current links, in item ID order,
 * as the `PUT` below returns them. Needs `inventory.read`; `404` for a missing product or variant.
 */
export async function fetchVariantRequirements(client, storeId, productId, variantId, signal) {
  const { data } = await client.get(`${storePath(storeId)}/products/${segment(productId)}/variants/${segment(variantId)}/inventory-items`, { signal });
  return data;
}

/**
 * `PUT /products/{p}/variants/{v}/inventory-items` `{ items: [{ inventoryItemId, requiredQuantity }] }` replaces the
 * variant's links (at most 20; `[]` removes them). Returns `{ productId, variantId, manageInventory, sellable,
 * items: [{ inventoryItemId, sku, title, requiredQuantity }] }`. A new link to an item whose owner differs from the
 * product's owner (shared items for a shared product) is `400` without a field.
 */
export async function replaceVariantRequirements(client, storeId, productId, variantId, body) {
  const { data } = await client.put(`${storePath(storeId)}/products/${segment(productId)}/variants/${segment(variantId)}/inventory-items`, body);
  return data;
}

/**
 * `GET /stock-locations` by name. Rows: `{ id, name, address: { address1, address2, company, city, province,
 * provinceId, districtId, wardId, postalCode, countryCode, phone } | null, createdAt, updatedAt }`.
 */
export async function listStockLocations(client, storeId, params = {}, signal) {
  return toPage(await client.get(`${storePath(storeId)}/stock-locations`, { query: clean({ page: 0, limit: 20, ...params }), signal }));
}

/** `POST /stock-locations` `{ name, address?: { address1, countryCode, … } }`. No deletion exists. */
export async function createStockLocation(client, storeId, body) {
  const { data } = await client.post(`${storePath(storeId)}/stock-locations`, body);
  return data;
}

/** `PATCH /stock-locations/{id}` `{ name?, address?: { …only changed fields; "" clears an optional one } }`. */
export async function updateStockLocation(client, storeId, locationId, body) {
  const { data } = await client.patch(`${storePath(storeId)}/stock-locations/${segment(locationId)}`, body);
  return data;
}
