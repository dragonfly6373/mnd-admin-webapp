// Staff pricing endpoints (TASK-008 slice 2). Contract: mnd-store-api pricing `PricingStaffController` and the
// `Staff*` DTOs (backend E05-T11, approved 2026-12-01, commit 3d2fb92; Pricing SAD §12). Price lists, promotions,
// campaigns and budgets are shared by every store: the path store is only the acting context. Price lists need
// `pricing.manage` (or `platform.pricing.manage`) for reads too; promotions, campaigns and budgets need
// `promotion.manage` (or the platform code). A `market_stall` store gets 403 unless the caller holds the platform
// code. No step-up, no `Idempotency-Key`, last write wins. Lists answer `{ data, meta }`; money is a JSON number.

export const MAX_PAGE = 100;
const base = (storeId) => `/stores/${encodeURIComponent(storeId)}`;
const segment = encodeURIComponent;
const clean = (query) => Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== ''));
const toPage = ({ data, meta }) => ({ rows: data ?? [], total: meta?.total ?? (data ?? []).length });

/** `GET /price-lists?status=&page=&limit=`: `{ id, title, description, type, status, startsAt, endsAt, rulesCount, … }`. */
export async function listPriceLists(client, storeId, params = {}, signal) {
  return toPage(await client.get(`${base(storeId)}/price-lists`, { query: clean({ page: 0, limit: 20, ...params }), signal }));
}

/** `GET /price-lists/{id}`: the summary fields plus `rules: [{ attribute, values }]` and `prices: [{ id, priceSetId, currencyCode, amount, minQuantity, maxQuantity, hasRules }]`. */
export async function fetchPriceList(client, storeId, priceListId, signal) {
  const { data } = await client.get(`${base(storeId)}/price-lists/${segment(priceListId)}`, { signal });
  return data;
}

/** `POST /price-lists`: header and rules, answered with the detail (200). Not replay-safe: a replay makes a second list. */
export async function createPriceList(client, storeId, body) {
  const { data } = await client.post(`${base(storeId)}/price-lists`, body);
  return data;
}

/** `PUT /price-lists/{id}`: replaces the header and every rule. Prices are not touched. */
export async function updatePriceList(client, storeId, priceListId, body) {
  const { data } = await client.put(`${base(storeId)}/price-lists/${segment(priceListId)}`, body);
  return data;
}

/** `PUT /price-lists/{id}/prices`: replaces the rule-free prices (at most 500); prices with price rules stay. A replay changes nothing. */
export async function replacePriceListPrices(client, storeId, priceListId, body) {
  const { data } = await client.put(`${base(storeId)}/price-lists/${segment(priceListId)}/prices`, body);
  return data;
}
