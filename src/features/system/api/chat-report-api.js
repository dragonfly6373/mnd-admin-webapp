// Chat moderation queue (TASK-039, store E21-T03, ADR-084 A7; `ChatModerationController`, store-api `main` cd0bc301).
// Every route needs the platform permission `platform.chat.moderate` (empty without MFA); an API key gets 403.
// Staff see the message text; no customer name, phone or address is part of the views.
const segment = encodeURIComponent;

/**
 * `GET /system/chat-reports?status=open|dismissed|actioned&page=&limit=`: `status` defaults to `open` on the server,
 * `limit` 1-100 (default 20), `page` from 0, OLDEST first (the longest-waiting report comes first). 400 for a bad status
 * or paging. Row: `{ id, status, reason (spam|abuse|scam|other), note|null, reportedAt, conversationId, orderId, storeId,
 * message { id, sender (buyer|seller), text, createdAt, hidden }, resolvedAt|null, resolutionNote|null }`.
 * Answers `{ data, meta: { total, page, limit } }`, normalized to `{ rows, total, page, limit }`.
 */
export async function listChatReports(client, { page = 0, limit = 20, status } = {}, signal) {
  const query = { page, limit };
  if (status) query.status = status;
  const { data, meta } = await client.get('/system/chat-reports', { query, signal });
  const rows = data ?? [];
  return { rows, total: meta?.total ?? rows.length, page: meta?.page ?? page, limit: meta?.limit ?? limit };
}

/** `GET /system/chat-reports/{id}` -> the report plus `transcript[]` (the last 100 messages, oldest first, hidden ones marked). 404 `reportNotFound`. */
export async function fetchChatReport(client, id, signal) {
  const { data } = await client.get(`/system/chat-reports/${segment(id)}`, { signal });
  return data;
}

/**
 * `POST /system/chat-reports/{id}/resolve` `{ outcome: 'dismissed'|'actioned', note? (<= 500) }` -> the report (200). A report
 * resolves once: a replay after it applied is a 409 `alreadyResolved`, so an unknown outcome means "check the report first".
 * `actioned` hides the message from both sides. The answer carries no transcript.
 */
export async function resolveChatReport(client, id, { outcome, note }) {
  const body = { outcome };
  if (note) body.note = note;
  const { data } = await client.post(`/system/chat-reports/${segment(id)}/resolve`, body);
  return data;
}
