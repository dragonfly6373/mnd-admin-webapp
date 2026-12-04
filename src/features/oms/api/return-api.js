// Staff order returns (TASK-038). Contract: backend note `2026-12-04-order-returns-routes.md` (store-api run 33,
// OrderReturnController; user decision 26d). Human sessions only; API keys get 403. Reads need `order.read`, the two
// writes `order.manage`, both in the path store; a return of another store is 404.
//
// `OrderReturnView`: { id, orderId, displayId, status, refundAmount, requestedAt, receivedAt,
//   items: [{ id, lineItemId, quantity, receivedQuantity, damagedQuantity, reasonId }] }.
// status: requested | partially_received | received | canceled. refundAmount is the VND refunded so far.

const returnPath = (storeId, returnId) => `/stores/${encodeURIComponent(storeId)}/returns/${encodeURIComponent(returnId)}`;

/** The backend's largest page (`limit` <= 100). */
export const MAX_LIMIT = 100;

/** `GET /stores/{storeId}/returns`, newest first; pagination is in the envelope `meta`. `status` takes one value. */
export async function listReturns(client, storeId, params = {}, signal) {
  const { status, page = 0, limit = 20 } = params;
  const { data, meta } = await client.get(`/stores/${encodeURIComponent(storeId)}/returns`, { query: { status: status || undefined, page, limit }, signal });
  return { rows: data ?? [], total: meta?.total ?? 0, page: meta?.page ?? page, limit: meta?.limit ?? limit };
}

export async function getReturn(client, storeId, returnId, signal) {
  const { data } = await client.get(returnPath(storeId, returnId), { signal });
  return data;
}

/**
 * `POST …/inspect`. `lines`: [{ returnItemId, receivedQuantity, damagedQuantity }] with CUMULATIVE totals per line
 * (never below the stored values). The inspection refunds the accepted units to the original payment method and
 * restocks them; sending the same body again changes nothing. Resolves to the return view.
 */
export async function inspectReturn(client, storeId, returnId, lines) {
  const { data } = await client.post(`${returnPath(storeId, returnId)}/inspect`, { lines });
  return data;
}

/** `POST …/cancel`: only while nothing was inspected. Resolves to the return view. */
export async function cancelReturn(client, storeId, returnId) {
  const { data } = await client.post(`${returnPath(storeId, returnId)}/cancel`);
  return data;
}

// Staff-recorded return shipments (TASK-041; store E08-T06-C, user decision S2). `ReturnShipmentView`: { id, returnId,
// method, carrierName, trackingCode, shippedAt, note, recordedAt }. method: BUYER_DROP_OFF | SELF_SHIP. Listing needs
// `order.read`, recording `order.manage`. A canceled or received return answers 409 reason `returnNotShippable`; a return
// of another store 404. Recording again with the same tracking code returns the FIRST shipment (no new one), so the
// answer for a replay looks like a fresh record; only a shipment without a tracking code can be duplicated.

/** `GET …/shipments`, oldest first. */
export async function listReturnShipments(client, storeId, returnId, signal) {
  const { data } = await client.get(`${returnPath(storeId, returnId)}/shipments`, { signal });
  return data ?? [];
}

/** `POST …/shipments` with `{ method, carrierName?, trackingCode?, shippedAt?, note? }`; resolves to the shipment view. */
export async function recordReturnShipment(client, storeId, returnId, body) {
  const { data } = await client.post(`${returnPath(storeId, returnId)}/shipments`, body);
  return data;
}
