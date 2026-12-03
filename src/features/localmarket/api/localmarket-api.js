// Local market endpoints (TASK-022). Contract: mnd-store-api modules/localmarket (StallReviewController,
// StallProfileController) at 9ec88be; Local Market SAD §4, §8. Every route answers 404 while the backend switch
// `store.localmarket.enabled` is off.
// - Platform review: `platform.localmarket.manage` (platform permissions need MFA, ADR-036 D6).
// - Stall profile: `localmarket.read` / `localmarket.manage` in the path store; 404 when the store is not a stall.

const segment = encodeURIComponent;
const stallPath = (stallId) => `/system/local-market/stalls/${segment(stallId)}`;
const profilePath = (storeId) => `/stores/${segment(storeId)}/local-market/stall`;

/** Stall statuses, as the backend names them (`Stall.STATUS_*`). */
export const StallStatus = Object.freeze({ PENDING: 'PENDING', VERIFIED: 'VERIFIED', REJECTED: 'REJECTED', SUSPENDED: 'SUSPENDED' });

/** The backend's largest queue page. */
export const MAX_QUEUE_LIMIT = 50;

/**
 * `GET /system/local-market/stall-applications?status=&page=&limit=`: oldest first, `page` 0-based, pagination in
 * the envelope `meta`. Rows are `StallView`s: `{ id, clusterId, applicantAuthIdentityId, displayName, buildingBlock,
 * unitLabel, offersSelfDelivery, offersPickup, defaultOpening, defaultClosing ("HH:mm:ss"), verificationStatus,
 * reviewReason, reviewedAt, storeId, stockLocationId, version, createdAt, updatedAt }`.
 */
export async function listStallQueue(client, { status = StallStatus.PENDING, page = 0, limit = 20 } = {}, signal) {
  const { data, meta } = await client.get('/system/local-market/stall-applications', { query: { status, page, limit }, signal });
  return { rows: data ?? [], total: meta?.total ?? 0, page: meta?.page ?? page, limit: meta?.limit ?? limit };
}

/**
 * `POST …/approve` `{ documentLast4, stockLocationId, dailyFeeOverride? }`. Creates the stall's store and its default
 * roles in one transaction. A replay on a verified stall returns the same store, so a retry after an unknown outcome
 * is safe; the backend stores no Idempotency-Key.
 */
export async function approveStall(client, stallId, { documentLast4, stockLocationId, dailyFeeOverride }) {
  const { data } = await client.post(`${stallPath(stallId)}/approve`, {
    documentLast4,
    stockLocationId,
    dailyFeeOverride: dailyFeeOverride || undefined,
  });
  return data;
}

/** `POST …/reject` (PENDING) or `…/suspend` (VERIFIED) with `{ reason }`; the reason is never logged. */
export async function reviewStallWithReason(client, stallId, action, reason) {
  const { data } = await client.post(`${stallPath(stallId)}/${action}`, { reason });
  return data;
}

/** `POST …/reinstate` (SUSPENDED), no body. */
export async function reinstateStall(client, stallId) {
  const { data } = await client.post(`${stallPath(stallId)}/reinstate`);
  return data;
}

/** `GET /stores/{storeId}/local-market/stall`: the store's own stall (`StallView`). */
export async function fetchStallProfile(client, storeId, signal) {
  const { data } = await client.get(profilePath(storeId), { signal });
  return data;
}

/** `PATCH /stores/{storeId}/local-market/stall` with only the changed fields (at least one). */
export async function updateStallProfile(client, storeId, changes) {
  const { data } = await client.patch(profilePath(storeId), changes);
  return data;
}

// Platform clusters (TASK-031 slice 1; backend E19-T02 writes, E19-T13 reads; `ClusterAdminController`,
// `platform.localmarket.manage`, 404 while the module is off).
const clusterPath = (clusterId) => `/system/local-market/clusters/${segment(clusterId)}`;

/** Cluster statuses, as the backend names them. */
export const ClusterStatus = Object.freeze({ ACTIVE: 'ACTIVE', SUSPENDED: 'SUSPENDED' });

/**
 * `GET /system/local-market/clusters?status=&q=&page=&limit=`: by code. Pagination is in the envelope `meta`. A row is
 * a `PlatformCluster`: `{ id, code, name, province, district, ward, addressLine, latitude, longitude, coverageRadiusM,
 * residentialUnits, salesChannelId, regionId, status, version, createdAt, updatedAt }`. `q` is at most 100 characters.
 */
export async function listClusters(client, { status = '', q = '', page = 0, limit = 20 } = {}, signal) {
  const query = { page, limit };
  if (status) query.status = status;
  if (q) query.q = q;
  const { data, meta } = await client.get('/system/local-market/clusters', { query, signal });
  return { rows: data ?? [], total: meta?.total ?? 0, page: meta?.page ?? page, limit: meta?.limit ?? limit };
}

/** `GET …/clusters/{id}`: one `PlatformCluster`. */
export async function fetchCluster(client, clusterId, signal) {
  const { data } = await client.get(clusterPath(clusterId), { signal });
  return data;
}

/**
 * `POST …/clusters`: the code is stored upper case; a live duplicate code is a 409, so a replay after an unknown outcome
 * is refused rather than doubled. The daily fee is not set here (a later fee action).
 */
export async function createCluster(client, body) {
  const { data } = await client.post('/system/local-market/clusters', body);
  return data;
}

/** `PATCH …/clusters/{id}` with only the changed fields (at least one); `status` is `SUSPENDED` or `ACTIVE`. Safe to repeat. */
export async function updateCluster(client, clusterId, body) {
  const { data } = await client.patch(clusterPath(clusterId), body);
  return data;
}

// Stall operating calendar and fee ledger (TASK-031 slice 2; backend E19-T06, E19-T07; `StallOperatingDayController`,
// `StallFeeController`). Read needs `localmarket.read`, writes `localmarket.manage`, in the path store; 404 when the store
// is not a stall or the module is off. Times are local (Asia/Ho_Chi_Minh).

/**
 * `GET …/operating-days?from=&to=` (dates `yyyy-mm-dd`; default today to 30 days ahead; at most 62 days): `{ data: [{ date,
 * opening, closing, feeStatus (SCHEDULED | PAID | UNPAID | WAIVED), version }] }`, oldest first.
 */
export async function listOperatingDays(client, storeId, { from, to } = {}, signal) {
  const { data } = await client.get(`/stores/${segment(storeId)}/local-market/operating-days`, { query: { from: from || undefined, to: to || undefined }, signal });
  return data ?? [];
}

/** `PUT …/operating-days/{date}` `{ opening, closing }`: creates the day or changes a SCHEDULED one (409 otherwise). Replay-safe. */
export async function putOperatingDay(client, storeId, date, body) {
  const { data } = await client.put(`/stores/${segment(storeId)}/local-market/operating-days/${segment(date)}`, body);
  return data;
}

/** `DELETE …/operating-days/{date}`: only a SCHEDULED day (409 otherwise); a second delete is a 404. */
export async function deleteOperatingDay(client, storeId, date) {
  await client.delete(`/stores/${segment(storeId)}/local-market/operating-days/${segment(date)}`);
}

/**
 * `GET …/fees?page=&limit=` (limit up to 100): `{ balance, dailyFee, entries: [{ id, entryType (TOP_UP | DAILY_FEE | …),
 * amount, balanceAfter, operatingDate, bankReference, transferredOn, reason, createdAt }], entriesTotal, page, limit }`,
 * newest first. The acting staff identity is not shown.
 */
export async function fetchStallFees(client, storeId, { page = 0, limit = 20 } = {}, signal) {
  const { data } = await client.get(`/stores/${segment(storeId)}/local-market/fees`, { query: { page, limit }, signal });
  return data;
}

// Platform fee actions (TASK-031 slice 4; backend E19-T07; `PlatformFeeController`, `platform.localmarket.manage`). Amounts
// are whole VND. Each answers the stall's account (`StallFeeAccountView`) except the settings call (`StallFeeSettings`).

/** `POST …/stalls/{id}/fee-top-ups` `{ amount (> 0), bankReference (1 to 100), transferredOn }` -> 201. A bank reference credits once (a replay is a 409). */
export async function topUpStallFee(client, stallId, body) {
  const { data } = await client.post(`${stallPath(stallId)}/fee-top-ups`, body);
  return data;
}

/** `POST …/stalls/{id}/fee-adjustments` `{ amount (signed, not 0), reason (1 to 500) }` -> 201. Not replay-safe; the balance cannot go below zero (409). */
export async function adjustStallFee(client, stallId, body) {
  const { data } = await client.post(`${stallPath(stallId)}/fee-adjustments`, body);
  return data;
}

/** `PATCH …/stalls/{id}/fee-settings` `{ dailyFeeOverride }` (whole VND, or null for the cluster default). Replay-safe. */
export async function setStallDailyFee(client, stallId, dailyFeeOverride) {
  const { data } = await client.patch(`${stallPath(stallId)}/fee-settings`, { dailyFeeOverride });
  return data;
}

/**
 * `PATCH /system/local-market/clusters/{id}/fee-settings` `{ defaultDailyFee }` (whole VND, 0 waives the fee for every stall without
 * an override; backend E19-T07, current value readable since E19-T17 as `PlatformCluster.defaultDailyFee`). No version; replay-safe.
 * Answers `{ id, dailyFee, version }`.
 */
export async function setClusterDefaultFee(client, clusterId, defaultDailyFee) {
  const { data } = await client.patch(`/system/local-market/clusters/${segment(clusterId)}/fee-settings`, { defaultDailyFee });
  return data;
}

// ---- Stall photos (TASK-031 slice 3, backend E19-T15 and E19-T16; `StallPhotoController`, `StallPhotoReviewController`) ----

export const PhotoStatus = Object.freeze({ PENDING: 'PENDING', APPROVED: 'APPROVED', REJECTED: 'REJECTED' });

/** At most six live (pending or approved) photos per stall. */
export const MAX_LIVE_PHOTOS = 6;
/** The backend refuses a file over 5 MB or over 40 megapixels, and anything but JPEG or PNG (it ignores the declared type). */
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const CAPTION_MAX = 80;

const photosPath = (storeId) => `/stores/${encodeURIComponent(storeId)}/local-market/stall/photos`;

/**
 * `GET …/stall/photos` (`localmarket.read`): every live photo of the store's stall, any status, in order:
 * `[{ id, status, caption, position, reviewReason, reviewedAt, sizes: [{ size, width, height, byteLength }], createdAt }]`.
 * `sizes` is empty once a rejected photo's images were erased.
 */
export async function listStallPhotos(client, storeId, signal) {
  const { data } = await client.get(photosPath(storeId), { signal });
  return data ?? [];
}

/**
 * `POST …/stall/photos` (`localmarket.manage`), multipart: `file` (JPEG or PNG) and an optional `caption` (at most 80
 * characters, no control characters). Creates a PENDING photo; answers the photo. 400 unreadable file / too many pixels / caption,
 * 413 file over 5 MB, 409 six live photos already. Not replay-safe: a second send makes a second photo.
 */
export async function uploadStallPhoto(client, storeId, { file, caption }) {
  const form = new FormData();
  form.append('file', file, file.name);
  if (caption) form.append('caption', caption);
  const { data } = await client.post(photosPath(storeId), form);
  return data;
}

/** `DELETE …/stall/photos/{id}` (`localmarket.manage`): erases the images and answers the remaining photos. A replay is a 404. */
export async function deleteStallPhoto(client, storeId, photoId) {
  const { data } = await client.delete(`${photosPath(storeId)}/${encodeURIComponent(photoId)}`);
  return data ?? [];
}

/**
 * `PUT …/stall/photos/order` `{ photoIds }` (`localmarket.manage`): every live (pending or approved) photo ID exactly once, first
 * shown first (1 to 6 IDs; a different set is a 400). Replace-all, so a replay is harmless. Answers the photos.
 */
export async function reorderStallPhotos(client, storeId, photoIds) {
  const { data } = await client.put(`${photosPath(storeId)}/order`, { photoIds });
  return data ?? [];
}

/** The API path of one rendition (`size` 800 or 1600, the long side) of the store's own photo, served as `image/jpeg`. */
export const stallPhotoImagePath = (storeId, photoId, size) => `${photosPath(storeId)}/${encodeURIComponent(photoId)}/${size}`;

/**
 * `GET /system/local-market/stall-photos?status=&stallId=&page=&limit=` (platform): live photos of every status, oldest first, no
 * `status` means all. Pagination in `meta`. Rows: `{ id, stallId, status, caption, position, reviewReason, reviewedBy, reviewedAt,
 * sizes, createdAt }`.
 */
export async function listPhotoReviews(client, { status = '', stallId = '', page = 0, limit = 20 } = {}, signal) {
  const query = { page, limit };
  if (status) query.status = status;
  if (stallId) query.stallId = stallId;
  const { data, meta } = await client.get('/system/local-market/stall-photos', { query, signal });
  return { rows: data ?? [], total: meta?.total ?? 0, page: meta?.page ?? page, limit: meta?.limit ?? limit };
}

/** The API path of one rendition of any stall's photo for a reviewer (any status, while the images are stored). */
export const reviewPhotoImagePath = (photoId, size) => `/system/local-market/stall-photos/${encodeURIComponent(photoId)}/${size}`;

/**
 * `POST …/{id}/approve` (also re-approves a rejected photo whose images still exist: 409 once erased or when the stall already has six
 * live photos) and `POST …/{id}/reject` `{ reason }` (1 to 500 characters, shown to the stall). Both are replay-safe: repeating the
 * same decision answers the photo unchanged. Answers the reviewed photo.
 */
export async function reviewStallPhoto(client, photoId, action, reason) {
  const path = `/system/local-market/stall-photos/${encodeURIComponent(photoId)}/${action}`;
  const { data } = await (action === 'reject' ? client.post(path, { reason }) : client.post(path));
  return data;
}

// ---- Intent dictionary (TASK-031 slice 4, backend E19-T09; `PlatformIntentRuleController`, `platform.localmarket.manage`) ----

/** At most 500 rules; a page holds at most 100. */
export const INTENT_LIMITS = Object.freeze({ phrases: 20, phraseLength: 100, categories: 50, priorityMax: 1000 });

/**
 * `GET /system/local-market/intent-rules?page=&limit=`: highest priority first, pagination in `meta`. Rows: `{ id, intentCode,
 * phrases[] (folded: lower case, no diacritics), categoryIds[], windowStart, windowEnd ("HH:mm" or null), priority }`.
 */
export async function listIntentRules(client, { page = 0, limit = 20 } = {}, signal) {
  const { data, meta } = await client.get('/system/local-market/intent-rules', { query: { page, limit }, signal });
  return { rows: data ?? [], total: meta?.total ?? 0, page: meta?.page ?? page, limit: meta?.limit ?? limit };
}

/**
 * `POST …/intent-rules` `{ intentCode (stored upper case, A-Z 0-9 _ up to 100), phrases (1 to 20, each up to 100 after folding),
 * categoryIds (up to 50), windowStart, windowEnd ("HH:mm", both or neither, different; an end before the start crosses midnight),
 * priority (0 to 1000, default 0) }`. 409 once 500 rules exist. Not replay-safe: a second send makes a second rule.
 */
export async function createIntentRule(client, body) {
  const { data } = await client.post('/system/local-market/intent-rules', body);
  return data;
}

/** `PATCH …/intent-rules/{id}` with only the changed fields; a window changes with both ends and is removed with `clearWindow: true`. Replay-safe. */
export async function updateIntentRule(client, id, body) {
  const { data } = await client.patch(`/system/local-market/intent-rules/${encodeURIComponent(id)}`, body);
  return data;
}

/** `DELETE …/intent-rules/{id}` (204): a soft delete; a replay is a 404. */
export async function deleteIntentRule(client, id) {
  await client.delete(`/system/local-market/intent-rules/${encodeURIComponent(id)}`);
}
