// Review moderation endpoints (TASK-019). Contract: mnd-store-api modules/feedback (ModerationController,
// ReviewReplyController, ReviewReportController) at ab920a5. All need `feedback.moderate` on the store.

const store = (storeId) => `/stores/${encodeURIComponent(storeId)}`;

/**
 * These list endpoints put pagination INSIDE `data` ({ data: [...], total, page, limit }) instead of the envelope
 * `meta`; normalize to { rows, total, page, limit }.
 */
function page(result) {
  const body = result.data ?? {};
  return { rows: body.data ?? [], total: body.total ?? 0, page: body.page ?? 0, limit: body.limit ?? 20 };
}

/** @param {{ status?: 'published'|'hidden', reported?: boolean, page?: number, limit?: number }} params */
export async function listReviews(client, storeId, { status, reported, page: pageIndex = 0, limit = 20 } = {}, signal) {
  return page(
    await client.get(`${store(storeId)}/reviews`, {
      query: { status: status || undefined, reported: reported ? 'true' : undefined, page: pageIndex, limit },
      signal,
    }),
  );
}

/** @param {{ action: 'HIDE'|'RESTORE', reasonCode: string, note?: string }} body */
export async function moderateReview(client, storeId, reviewId, { action, reasonCode, note }) {
  const { data } = await client.post(`${store(storeId)}/reviews/${encodeURIComponent(reviewId)}/moderation`, {
    action,
    reasonCode,
    note: note?.trim() ? note.trim() : undefined,
  });
  return data;
}

/** Creates the reply (no version) or replaces it (`version` = the reply's current version). */
export async function putReply(client, storeId, reviewId, { body, version }) {
  const { data } = await client.put(`${store(storeId)}/reviews/${encodeURIComponent(reviewId)}/reply`, {
    body,
    version: version ?? undefined,
  });
  return data;
}

export async function deleteReply(client, storeId, reviewId) {
  await client.delete(`${store(storeId)}/reviews/${encodeURIComponent(reviewId)}/reply`);
}

/** @param {{ status?: 'open'|'resolved'|'dismissed', page?: number, limit?: number }} params */
export async function listReports(client, storeId, { status = 'open', page: pageIndex = 0, limit = 20 } = {}, signal) {
  return page(await client.get(`${store(storeId)}/review-reports`, { query: { status, page: pageIndex, limit }, signal }));
}

/** @param {'RESOLVE'|'DISMISS'} outcome */
export async function resolveReport(client, storeId, reportId, outcome) {
  const { data } = await client.post(`${store(storeId)}/review-reports/${encodeURIComponent(reportId)}/resolution`, { outcome });
  return data;
}
