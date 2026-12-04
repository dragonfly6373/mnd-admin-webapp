// Staff booking endpoints (TASK-027). Contract: mnd-store-api `BookingStaffController` (E17-T02) and
// `BookingInstanceController` (E17-T06), read at backend `main` 7aba1b2. All routes are signed-in only (API keys get
// 403) and check `booking.read` (reads) or `booking.manage` (writes) in the path store; `booking.manage` does not imply
// `booking.read` (backend D3). Resource lists are plain arrays; the roster is paginated in the envelope `meta`.

const segment = encodeURIComponent;
const base = (storeId) => `/stores/${segment(storeId)}`;
const clean = (query) => Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== ''));

/** Resource kinds, as the backend stores them (`BookingResourceRequest.kind`). */
export const ResourceKind = Object.freeze({ FACILITY: 'FACILITY', PRACTITIONER: 'PRACTITIONER', SESSION: 'SESSION' });

/** Roster statuses the backend names (E17-T06). */
export const BookingStatus = Object.freeze({ CONFIRMED: 'CONFIRMED', CHECKED_IN: 'CHECKED_IN', COMPLETED: 'COMPLETED', NO_SHOW: 'NO_SHOW', CANCELED: 'CANCELED' });

/** The roster's largest page (backend: limit 1-100). */
export const MAX_ROSTER_LIMIT = 100;

/** `GET /booking/resources`: `[{ id, storeId, name, kind, timeZone, slotMinutes, bufferMinutes, capacity, minParticipants, variantId, stockLocationId, active, version }]`. */
export async function listResources(client, storeId, signal) {
  const { data } = await client.get(`${base(storeId)}/booking/resources`, { signal });
  return data ?? [];
}

export async function fetchResource(client, storeId, resourceId, signal) {
  const { data } = await client.get(`${base(storeId)}/booking/resources/${segment(resourceId)}`, { signal });
  return data;
}

/** `POST /booking/resources` (201): not replay-safe (no Idempotency-Key), so a replay makes a second resource. */
export async function createResource(client, storeId, body) {
  const { data } = await client.post(`${base(storeId)}/booking/resources`, body);
  return data;
}

/** `PATCH /booking/resources/{id}`: only the fields present change; `kind` and `timeZone` are fixed at creation. */
export async function updateResource(client, storeId, resourceId, body) {
  const { data } = await client.patch(`${base(storeId)}/booking/resources/${segment(resourceId)}`, body);
  return data;
}

/**
 * `GET …/schedule` (backend E17-T15, ADR-078; answers ADMIN-REQ-2026-12-02-booking-schedule-reads; `booking.read`): `{ resourceId, rules: [{ id, weekday,
 * opensAt, closesAt, validFrom, validTo }], blackouts: [{ id, resourceId, startsAt, endsAt, reason, slotsClosed: 0, slotsRemoved: 0 }] }`.
 * Rules: every live rule, weekday then opening time (including ones whose `validTo` has passed). Blackouts: only those that end
 * after now, soonest first (past ones are not listed). Another store's or an unknown resource is a 404.
 */
export async function fetchSchedule(client, storeId, resourceId, signal) {
  const { data } = await client.get(`${base(storeId)}/booking/resources/${segment(resourceId)}/schedule`, { signal });
  return data;
}

/** `PUT …/schedule` `{ rules: [{ weekday, opensAt, closesAt, validFrom, validTo }] }`: replaces every weekly rule. Replay-safe. Answers `{ resourceId, rules, slotsCreated, slotsClosed, slotsRemoved }`. */
export async function replaceSchedule(client, storeId, resourceId, body) {
  const { data } = await client.put(`${base(storeId)}/booking/resources/${segment(resourceId)}/schedule`, body);
  return data;
}

/** `POST …/blackouts` `{ startsAt, endsAt, reason }` (201): not replay-safe. Answers `{ id, resourceId, startsAt, endsAt, reason, slotsClosed, slotsRemoved }`. */
export async function addBlackout(client, storeId, resourceId, body) {
  const { data } = await client.post(`${base(storeId)}/booking/resources/${segment(resourceId)}/blackouts`, body);
  return data;
}

/** `DELETE …/blackouts/{id}` (204). A replay is a 404. */
export async function removeBlackout(client, storeId, resourceId, blackoutId) {
  await client.delete(`${base(storeId)}/booking/resources/${segment(resourceId)}/blackouts/${segment(blackoutId)}`);
}

/** `GET /booking/slots?resourceId=&from=&to=` (a window of at most 31 days; default now to +7 days): `[{ id, resourceId, startsAt, endsAt, capacity, heldQuantity, bookedQuantity, minParticipants, status }]`. */
export async function listSlots(client, storeId, params = {}, signal) {
  const { data } = await client.get(`${base(storeId)}/booking/slots`, { query: clean(params), signal });
  return data ?? [];
}

/**
 * `GET /bookings?slotId=&status=&from=&to=&page=&limit=`: soonest slot first, `page` 0-based. Rows: `{ instanceId,
 * orderId, orderLineItemId, slotId, resourceId, startsAt, endsAt, quantity, customerId (opaque), status, checkedInAt,
 * completedAt, canceledAt, cancelReasonCode }`. No name or contact detail is returned.
 */
export async function listRoster(client, storeId, params = {}, signal) {
  const { data, meta } = await client.get(`${base(storeId)}/bookings`, { query: clean({ page: 0, limit: 20, ...params }), signal });
  return { rows: data ?? [], total: meta?.total ?? (data ?? []).length, page: meta?.page ?? 0, limit: meta?.limit ?? 20 };
}

/**
 * `POST /bookings/{id}/check-in|complete|no-show|cancel` with an optional `Idempotency-Key`; `cancel` needs
 * `{ reasonCode }`. Answers `{ booking, replayed, refundNote }`. A cancellation does not refund (the refund is a separate payment call).
 */
export async function transitionBooking(client, storeId, instanceId, action, { reasonCode, idempotencyKey } = {}) {
  const path = `${base(storeId)}/bookings/${segment(instanceId)}/${action}`;
  const options = idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : undefined;
  const { data } = await (action === 'cancel' ? client.post(path, { reasonCode }, options) : client.post(path, undefined, options));
  return data;
}

/**
 * `POST /bookings/tickets/resolve` `{ token }` (store ADR-100; `booking.read`): `{ instanceId, slotId, resourceId, startsAt, endsAt, quantity, status }`.
 * No buyer name. `404 reason=ticketNotFound`, `409 reason=ticketExpired`, `403`, `400`. The token travels in the body only.
 */
export async function resolveTicket(client, storeId, token) {
  const { data } = await client.post(`${base(storeId)}/bookings/tickets/resolve`, { token });
  return data;
}
