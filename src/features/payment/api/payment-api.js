import { worklistQuery } from '../utils/worklist-kind.js';

// Staff payment operations (TASK-012). Contracts, at mnd-store-api d2e6085:
// - Reads (E07-T12, `payment.read` in the path store): OMS's OrderPaymentController
//   `GET /stores/{storeId}/orders/{orderId}/payments` -> { orderId, storeId, collections: PaymentCollectionDetail[] }.
//   Collections the payment module does not place in this store are left out.
// - Writes (E07-T11, PaymentController): `POST /payments/capture` and `POST /payments/refund`. The store is the one
//   that owns the payment's collection, so the body names only the payment; a human needs `payment.manage` there
//   (`403` without it anywhere, `404` for another store). Both need an `Idempotency-Key`: the same key replays the
//   operation (and asks the provider again when it is awaiting), so it is kept for retries of the same request.
//   A refund needs a PAYMENT_REFUND step-up proof bound to the payment ID, except on a replay.
//   The answer is { id, paymentId, amount, currencyCode, status: succeeded | failed | requires_reconciliation }.

export async function getOrderPayments(client, storeId, orderId, signal) {
  const { data } = await client.get(`/stores/${encodeURIComponent(storeId)}/orders/${encodeURIComponent(orderId)}/payments`, { signal });
  return data;
}

/** @param {{ paymentId: string, amount: string }} body  amount: an exact decimal string */
export async function capturePayment(client, body, { operationKey, headers } = {}) {
  const { data } = await client.post('/payments/capture', body, { headers: { ...headers, 'Idempotency-Key': operationKey } });
  return data;
}

/**
 * @param {{ paymentId: string, amount: string, note?: string }} body  A replay must repeat the same amount and note
 *   (else `409`). There is no staff list of refund reasons (E07-T12 D5c), so no reason is sent.
 */
export async function refundPayment(client, body, { operationKey, headers } = {}) {
  const { data } = await client.post('/payments/refund', body, { headers: { ...headers, 'Idempotency-Key': operationKey } });
  return data;
}

/**
 * `POST /stores/{storeId}/payments/{paymentId}/captures/{captureId}/reconcile` and `…/refunds/{refundId}/reconcile`
 * (E07-T14, `payment.manage`, checked before any lookup): no body, no key to know. The backend asks the provider
 * through the operation's own stored key and answers the operation `{ id, paymentId, amount, currencyCode, status }`
 * with its new status. Repeating it is harmless: a settled row answers as it is. `404` for another store's payment
 * or a capture or refund that is not on the payment; `409` when a COD capture lacks its delivery data.
 * @param {'capture'|'refund'} kind
 */
export async function reconcileOperation(client, storeId, kind, paymentId, operationId) {
  const part = kind === 'refund' ? 'refunds' : 'captures';
  const { data } = await client.post(`/stores/${encodeURIComponent(storeId)}/payments/${encodeURIComponent(paymentId)}/${part}/${encodeURIComponent(operationId)}/reconcile`);
  return data;
}

/**
 * `GET /stores/{storeId}/payment-reconciliation-worklist?page=&limit=` (store E07-T34, `payment.read` in the path store):
 * captures and refunds in `requires_reconciliation`, newest `createdAt` first, read only. `page` from 0, `limit` 1-100,
 * `(page + 1) * limit` at most 1000 (else `400`). Pagination is in the envelope `meta`. A row is
 * `{ orderId|null, orderDisplayId|null, operationKind: capture|refund, operationId, paymentId, collectionId, amount (number, currency
 * units), currencyCode, providerId, state, createdAt, updatedAt }`; the order fields are null when no order of the store is linked.
 */
export async function listReconciliationWorklist(client, storeId, { page = 0, limit = 30, operationKind } = {}, signal) {
  const { data, meta } = await client.get(`/stores/${encodeURIComponent(storeId)}/payment-reconciliation-worklist`, { query: worklistQuery({ page, limit, operationKind }), signal });
  return { rows: data ?? [], total: meta?.total ?? 0, page: meta?.page ?? page, limit: meta?.limit ?? limit };
}
