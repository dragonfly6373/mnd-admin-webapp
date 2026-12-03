// Platform dashboard summary (TASK-013, store E11-T09, ADR-086 PROPOSED). Counts only, platform-wide.

/**
 * `GET /system/dashboard/summary` -> `{ generatedAt, workflows?, notifications?, search? }`. Each section is present only
 * when the caller holds its read permission (`platform.workflows.read` or `platform.workflows.operate`, `platform.notifications.read`,
 * `platform.search.read`); a caller with none of them gets 403 (store ASSUMPTION). `Cache-Control: private, max-age=30`.
 * workflows: `{ failed, running, oldestFailedAt|null }`; notifications: `{ failedLast24h, pendingOlderThan1h }`;
 * search: `{ activeVersionStatus|null, lastSyncError (boolean), lastSyncAt|null }`. No moderation section yet (proposal).
 */
export async function fetchDashboardSummary(client, signal) {
  const { data } = await client.get('/system/dashboard/summary', { signal });
  return data ?? {};
}
