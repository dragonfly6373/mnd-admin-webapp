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
