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
