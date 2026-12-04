// Staff catalog endpoints (TASK-007). Contract: mnd-store-api catalog `CatalogStaffController` and its `Staff*` DTOs
// at d2e6085 (backend E04-T08, catalog SAD §3.4). The catalog is shared by every store: the path store is only the
// acting context for the permission check. Reads need `catalog.read` (or `platform.catalog.read`), writes
// `catalog.manage` (or `platform.catalog.manage`); no step-up.

/** Largest page the backend serves (`limit` ≤ 100). */
export const MAX_PAGE = 100;

export const storePath = (storeId) => `/stores/${encodeURIComponent(storeId)}`;
const segment = encodeURIComponent;

/** Empty strings in filters mean "no filter". */
const clean = (query) => Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== ''));

/** `{ data, meta }` of a list -> `{ rows, total }`. */
export const toPage = ({ data, meta }) => ({ rows: data ?? [], total: meta?.total ?? (data ?? []).length });

/**
 * `GET /products`: summaries in every status, by title.
 * Rows: `{ id, title, handle, status, thumbnail, collectionId, typeId, variantCount, createdAt, updatedAt }`.
 * @param {{ status?, q?, categoryId?, collectionId?, salesChannelId?, page?, limit? }} params
 */
export async function listProducts(client, storeId, params = {}, signal) {
  return toPage(await client.get(`${storePath(storeId)}/products`, { query: clean({ page: 0, limit: 20, ...params }), signal }));
}

/**
 * `GET /products/{id}`: the staff detail. `{ id, title, handle, subtitle, description, status, thumbnail, giftcard,
 * discountable, weight, length, height, width, originCountry, hsCode, midCode, material, collectionId, typeId,
 * tagIds, categories: [{ id, name, handle, active, internal }], images: [{ id, url, rank }],
 * options: [{ id, title, exclusive, values: [{ id, value, rank }] }], variants: [variant], salesChannelIds, … }`.
 */
export async function fetchProduct(client, storeId, productId, signal) {
  const { data } = await client.get(`${storePath(storeId)}/products/${segment(productId)}`, { signal });
  return data;
}

/** `POST /products`: returns the detail. Variants are added through `createVariant`. */
export async function createProduct(client, storeId, body) {
  const { data } = await client.post(`${storePath(storeId)}/products`, body);
  return data;
}

/** `PATCH /products/{id}`: only the given fields; "" clears a text field; a list replaces the whole set. */
export async function updateProduct(client, storeId, productId, body) {
  const { data } = await client.patch(`${storePath(storeId)}/products/${segment(productId)}`, body);
  return data;
}

/** `DELETE /products/{id}` (`204`); `409` while one of its variants has an active reservation. */
export async function deleteProduct(client, storeId, productId) {
  await client.delete(`${storePath(storeId)}/products/${segment(productId)}`);
}

/**
 * Variant writes return the variant: `{ id, title, sku, barcode, ean, upc, thumbnail, rank, manageInventory,
 * allowBackorder, weight, length, height, width, originCountry, hsCode, midCode, material,
 * options: [{ id, value, rank }], images }`.
 */
export async function createVariant(client, storeId, productId, body) {
  const { data } = await client.post(`${storePath(storeId)}/products/${segment(productId)}/variants`, body);
  return data;
}

export async function updateVariant(client, storeId, productId, variantId, body) {
  const { data } = await client.patch(`${storePath(storeId)}/products/${segment(productId)}/variants/${segment(variantId)}`, body);
  return data;
}

export async function deleteVariant(client, storeId, productId, variantId) {
  await client.delete(`${storePath(storeId)}/products/${segment(productId)}/variants/${segment(variantId)}`);
}

// Variant base prices (TASK-008 slice 1, backend E04-T13 at a5705e1, ADR-052 D2/D3). Both routes need
// `pricing.manage` in the path store or `platform.pricing.manage`; the read needs it too. An owned product's prices
// are reachable only from its owning store (`404` from any other), and a shared product's not from a market stall
// (`403`). Several live price sets on one variant are `409`. No step-up; a repeated identical `PUT` changes nothing.
const pricesPath = (storeId, productId, variantId) => `${storePath(storeId)}/products/${segment(productId)}/variants/${segment(variantId)}/prices`;

/**
 * `GET …/variants/{variantId}/prices`: `{ productId, variantId, priceSetId, prices: [{ id, currencyCode, amount,
 * minQuantity, maxQuantity }] }`. `priceSetId` is null and `prices` empty while the variant is unpriced. Prices are
 * ordered by currency, then minimum quantity; amounts are at the currency's precision; bounds are nullable.
 */
export async function fetchVariantPrices(client, storeId, productId, variantId, signal) {
  const { data } = await client.get(pricesPath(storeId, productId, variantId), { signal });
  return data;
}

/**
 * `PUT …/variants/{variantId}/prices` with `{ prices: [{ currencyCode, amount, minQuantity?, maxQuantity? }] }`
 * (at most 50; amounts and bounds as decimal strings). Replaces every base price and returns the same shape as the
 * read. The first non-empty write creates and links the variant's price set.
 */
export async function replaceVariantPrices(client, storeId, productId, variantId, body) {
  const { data } = await client.put(pricesPath(storeId, productId, variantId), body);
  return data;
}

/**
 * `GET /categories` (inactive and internal included), by rank.
 * Rows: `{ id, name, description, handle, parentCategoryId, depth, active, internal, rank, createdAt, updatedAt }`.
 */
export async function listCategories(client, storeId, params = {}, signal) {
  return toPage(await client.get(`${storePath(storeId)}/categories`, { query: clean({ page: 0, limit: 20, ...params }), signal }));
}

/** Every category, page by page (at most `maxPages` pages of 100), to draw the tree and offer pickers. */
export async function listAllCategories(client, storeId, signal, maxPages = 10) {
  const rows = [];
  let total = 0;
  for (let page = 0; page < maxPages; page += 1) {
    const result = await listCategories(client, storeId, { page, limit: MAX_PAGE }, signal);
    rows.push(...result.rows);
    total = result.total;
    if (rows.length >= total || result.rows.length < MAX_PAGE) break;
  }
  return { rows, total, complete: rows.length >= total };
}

export async function createCategory(client, storeId, body) {
  const { data } = await client.post(`${storePath(storeId)}/categories`, body);
  return data;
}

/** `parentCategoryId: ""` moves the category (with its subtree) to the root. */
export async function updateCategory(client, storeId, categoryId, body) {
  const { data } = await client.patch(`${storePath(storeId)}/categories/${segment(categoryId)}`, body);
  return data;
}

/** `409` while the category has a live child. Its product memberships are removed. */
export async function deleteCategory(client, storeId, categoryId) {
  await client.delete(`${storePath(storeId)}/categories/${segment(categoryId)}`);
}

/** `GET /collections`, by title. Rows: `{ id, title, handle, createdAt, updatedAt }`. */
export async function listCollections(client, storeId, params = {}, signal) {
  return toPage(await client.get(`${storePath(storeId)}/collections`, { query: clean({ page: 0, limit: 20, ...params }), signal }));
}

export async function createCollection(client, storeId, body) {
  const { data } = await client.post(`${storePath(storeId)}/collections`, body);
  return data;
}

export async function updateCollection(client, storeId, collectionId, body) {
  const { data } = await client.patch(`${storePath(storeId)}/collections/${segment(collectionId)}`, body);
  return data;
}

/** Clears the collection on its products. */
export async function deleteCollection(client, storeId, collectionId) {
  await client.delete(`${storePath(storeId)}/collections/${segment(collectionId)}`);
}

/**
 * `GET …/products/{productId}/variants/{variantId}/diagnostics?channelId=&regionId=` (`catalog.read`; store E04-T11): every
 * sellability check run to the end, read only, no personal data. `{ productId, variantId, channelId|null, regionId|null,
 * sellable, checks: [{ code, status: OK|FAILED|UNAVAILABLE, reason|null }], stock: [{ locationId, inventoryManaged,
 * backorderAllowed, availableQuantity }], price: { currencyCode, amount } | null }`. Without a channel the channel, stock
 * and shipping checks are absent; without a region the price checks and `price` are. `404` for another store's owned product.
 */
export async function fetchVariantDiagnostics(client, storeId, productId, variantId, { channelId, regionId } = {}, signal) {
  const { data } = await client.get(`${storePath(storeId)}/products/${encodeURIComponent(productId)}/variants/${encodeURIComponent(variantId)}/diagnostics`, {
    signal,
    query: { channelId: channelId || undefined, regionId: regionId || undefined },
  });
  return data;
}
