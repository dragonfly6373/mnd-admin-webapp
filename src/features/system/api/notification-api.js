// Notification delivery log (TASK-013, store E11-T07, ADR-086 PROPOSED). Read-only. Both routes need the platform
// permission `platform.notifications.read` (an ASSUMPTION of the store, empty without MFA) and answer 403 without it.
// Recipients, receiver ids, `data` and `providerData` are never returned. Retry is not built: no control exists.

/**
 * `GET /system/notifications?status&channel&providerId&resourceType&resourceId&from&to&page&limit`: newest first, `limit`
 * 1-100 (default 20), `page` from 0, `from`/`to` ISO-8601 with offset on `createdAt`. 400 for an unknown status, bad
 * paging, an unparsable date or `from` after `to`. Row: `{ id, channel, template, status, triggerType, resourceType,
 * resourceId, providerId, providerHandle, externalId, failureReason (one line, max 200 chars), attemptCount, createdAt,
 * updatedAt }`. Normalized to `{ rows, total, page, limit }`.
 */
export async function listNotifications(client, { page = 0, limit = 20, ...filters } = {}, signal) {
  const query = { page, limit };
  for (const [key, value] of Object.entries(filters)) if (value) query[key] = value;
  const { data, meta } = await client.get('/system/notifications', { query, signal });
  const rows = data ?? [];
  return { rows, total: meta?.total ?? rows.length, page: meta?.page ?? page, limit: meta?.limit ?? limit };
}

/** `GET /system/notifications/providers` -> `[{ id, handle, name, isEnabled, channels[] }]`. */
export async function listNotificationProviders(client, signal) {
  const { data } = await client.get('/system/notifications/providers', { signal });
  return data ?? [];
}
