// Staff store configuration endpoints. Contracts: mnd-store-api storeconfig `StoreSettingsController`,
// `SalesChannelStaffController`, `RegionController` and oms `StockLocationStaffController` at d2e6085
// (backend E03-T10, E03-T08, E03-T11, E04-T09; store SAD §8A/§8B). See TASK-009 "Contract check".
import { createQueryKeys } from '@common/query/query-keys.js';

const base = createQueryKeys('storeconfig');

export const storeconfigKeys = Object.freeze({
  ...base,
  /** GET /stores/{storeId}: one store's summary. */
  summary: (storeId) => ['storeconfig', 'summary', storeId],
  /** GET /stores/{storeId}/settings. */
  settings: (storeId) => ['storeconfig', 'settings', storeId],
  /** Sales channels are shared across stores; every store's list is invalidated by `channels()`. */
  channels: (storeId) => (storeId ? ['storeconfig', 'channels', storeId] : ['storeconfig', 'channels']),
  /** GET /regions (shared). */
  regions: () => ['storeconfig', 'regions'],
  /**
   * GET /stores/{storeId}/stock-locations: the first page, to offer locations for linking. With a `providerId`, only
   * the locations that provider serves (planning); the key extends the plain one, so invalidating that covers both.
   */
  stockLocations: (storeId, providerId) => ['storeconfig', 'stock-locations', storeId, ...(providerId ? [{ providerId }] : [])],
  /** GET /stores/{storeId}/stock-locations/{id}: used only for display names. */
  stockLocation: (storeId, locationId) => ['storeconfig', 'stock-location', storeId, locationId],
});

const storePath = (storeId) => `/stores/${encodeURIComponent(storeId)}`;

/**
 * `GET /stores/{storeId}` for any member of the store: `{ storeId, name, defaultCurrencyCode, kind }`
 * (`defaultCurrencyCode` is null while the store has no single default currency; `kind` is `standard` or
 * `market_stall`, never null, backend E03-T15). 403 for a non-member.
 */
export async function fetchStoreSummary(client, storeId, { signal } = {}) {
  const { data } = await client.get(storePath(storeId), { signal });
  return data;
}

/**
 * `GET /stores/{storeId}/settings` for any member:
 * `{ storeId, name, defaultCurrencyCode, supportedCurrencies: [{ code, precision }], supportedLocales: string[],
 *    defaultRegionId, defaultSalesChannelId, defaultLocationId, reservationExpiryMinutes, incomplete }`.
 * Nullable: `defaultCurrencyCode`, the three default IDs, and `reservationExpiryMinutes` (null = global default).
 * Currency codes are canonical upper case (backend ADR-065, E03-T14).
 */
export async function fetchStoreSettings(client, storeId, { signal } = {}) {
  const { data } = await client.get(`${storePath(storeId)}/settings`, { signal });
  return data;
}

/**
 * `PATCH /stores/{storeId}/settings`: one atomic change with `store.settings.manage` and a `STORE_SETTINGS_CHANGE`
 * step-up proof (target: the store ID) in `headers`. Body fields are all optional, at least one is required:
 * `addCurrencies`, `addLocales`, `defaultCurrencyCode`, `defaultRegionId`, `defaultSalesChannelId`,
 * `defaultLocationId`, `reservationExpiry: { minutes }` (`minutes: null` clears it). Returns the new settings.
 * Currency codes are upper-cased by the backend (ADR-065); one that is not three letters is a form-level `400`
 * ("Currency code must be three letters (ISO 4217)", no field path), checked only after the step-up is consumed.
 */
export async function updateStoreSettings(client, storeId, body, { headers } = {}) {
  const { data } = await client.patch(`${storePath(storeId)}/settings`, body, { headers });
  return data;
}

/** `GET /stores/{storeId}/sales-channels`: every channel (shared), `[{ id, name, description, disabled, stockLocationIds, regionId }]`. */
export async function listSalesChannels(client, storeId, { signal } = {}) {
  const { data } = await client.get(`${storePath(storeId)}/sales-channels`, { signal });
  return data ?? [];
}

/**
 * `POST /stores/{storeId}/sales-channels` `{ name, description?, disabled, stockLocationIds? }` with
 * `store.sales_channels.manage` (or `platform.sales_channels.manage`) and a step-up proof. Returns the channel.
 */
export async function createSalesChannel(client, storeId, body, { headers } = {}) {
  const { data } = await client.post(`${storePath(storeId)}/sales-channels`, body, { headers });
  return data;
}

/**
 * `PATCH /stores/{storeId}/sales-channels/{channelId}`
 * `{ name?, description?, disabled?, addStockLocationIds?, removeStockLocationIds? }`. An empty `description` clears
 * it. `409` when the change would disable, or unlink the default location of, an active store's default channel.
 */
export async function updateSalesChannel(client, storeId, channelId, body, { headers } = {}) {
  const { data } = await client.patch(`${storePath(storeId)}/sales-channels/${encodeURIComponent(channelId)}`, body, { headers });
  return data;
}

/**
 * `PUT /stores/{storeId}/sales-channels/{channelId}/region` `{ regionId }` (store E15-T10, ADR-095 D1): links the channel
 * to a region, or clears the link when `regionId` is blank. Same permission and step-up as every channel edit. Returns
 * the channel (`regionId` is `null` when unlinked).
 */
export async function setSalesChannelRegion(client, storeId, channelId, regionId, { headers } = {}) {
  const { data } = await client.put(`${storePath(storeId)}/sales-channels/${encodeURIComponent(channelId)}/region`, { regionId }, { headers });
  return data;
}

/** `GET /regions` for any session: `[{ regionId, name, currencyCode, currencyPrecision, automaticTaxes, enabledPaymentProviderIds }]`. */
export async function listRegions(client, { signal } = {}) {
  const { data } = await client.get('/regions', { signal });
  return data ?? [];
}

/**
 * `GET /stores/{storeId}/stock-locations/{locationId}` with `inventory.read`: `{ id, name, address, … }`.
 * Stock locations belong to inventory (TASK-007); storeconfig reads them only to name the IDs it shows.
 */
export async function fetchStockLocation(client, storeId, locationId, { signal } = {}) {
  const { data } = await client.get(`${storePath(storeId)}/stock-locations/${encodeURIComponent(locationId)}`, { signal });
  return data;
}

/** Largest page the backend serves (`limit` ≤ 100, oms SAD). */
export const STOCK_LOCATION_PAGE = 100;

/**
 * `GET /stores/{storeId}/stock-locations?limit=100` with `inventory.read`: the first page of locations by name,
 * `{ rows: [{ id, name, … }], total }`. Used to offer locations when linking them to a channel. `providerId` (backend
 * E09-T11 D4) keeps only the live locations with a live link to that provider while it is enabled: exactly the
 * locations a fulfillment plan with that provider accepts. An unknown or disabled provider gives no rows.
 */
export async function listStockLocations(client, storeId, { providerId, signal } = {}) {
  const query = { page: 0, limit: STOCK_LOCATION_PAGE, providerId: providerId || undefined };
  const { data, meta } = await client.get(`${storePath(storeId)}/stock-locations`, { query, signal });
  return { rows: data ?? [], total: meta?.total ?? (data ?? []).length };
}

/**
 * `GET /stores/{storeId}/rating-summary` (public, backend E16-T07, `StoreRatingSummaryResponse`):
 * `{ storeId, ratingCount, averageRating (two decimals), ratingCounts: { "1".."5": n } }`; every value is zero while the
 * store has no published rating. Only published, non-withdrawn ratings count (their overall score).
 */
export async function fetchRatingSummary(client, storeId, { signal } = {}) {
  const { data } = await client.get(`${storePath(storeId)}/rating-summary`, { signal });
  return data;
}
