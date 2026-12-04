// Direct VietQR payments for a stall (TASK-048, backend E07-T18; PaymentPayeeAccountController, PaymentStaffController):
// - `GET/PUT /stores/{storeId}/payments/payee-account` (`payment.manage`, `Cache-Control: no-store`). The answer is
//   { storeId, account: { bankBin, bankName, accountNumber, accountName, updatedAt } | null, consentNoticeCode,
//   consentNotice }; the account number and holder name come back unmasked and are never cached here. A `PUT` is
//   human-only, takes a STORE_SETTINGS_CHANGE proof in `X-Step-Up-Token` and the body { bankBin (6 digits, on the
//   store's bank list), accountNumber (1-19 letters or digits), accountName (1-50 characters) }; `400` names the field.
// - `POST /stores/{storeId}/payments/{collectionId}/confirm-received` (`payment.manage`, no body): captures a direct
//   transfer that is awaiting collection. A replay returns the same capture (`200`); `409` when the collection is
//   canceled, not a direct transfer, or not awaiting; `404` for another store's collection. The answer is a
//   `PaymentOperationResponse` { id, paymentId, amount, currencyCode, status }.

const base = (storeId) => `/stores/${encodeURIComponent(storeId)}/payments`;

export async function getPayeeAccount(client, storeId, signal) {
  const { data } = await client.get(`${base(storeId)}/payee-account`, { signal });
  return data;
}

/** @param {{ bankBin: string, accountNumber: string, accountName: string }} body */
export async function savePayeeAccount(client, storeId, body, { headers } = {}) {
  const { data } = await client.put(`${base(storeId)}/payee-account`, body, { headers });
  return data;
}

export async function confirmTransferReceived(client, storeId, collectionId) {
  const { data } = await client.post(`${base(storeId)}/${encodeURIComponent(collectionId)}/confirm-received`);
  return data;
}
