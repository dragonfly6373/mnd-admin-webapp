// Exact money arithmetic and labels for staff payment operations (TASK-012, backend E07-T11/E07-T12).
// Amounts are BigDecimal on the backend, in major units at the currency's standard fraction digits. They are
// validated and sent as decimal strings and compared as scaled BigInts, never through floating point. The exact
// decimal helpers are shared in `@common/utils/money.js`; they are re-exported here for the payment screens.
import { ErrorKind } from '@common/api/api-error.js';
import { currencyDigits, DECIMAL, fromMinor, toMinor } from '@common/utils/money.js';

export { currencyDigits, fromMinor, toMinor };

/** Backend permission codes (E07-T11 V044, E07-T12 V046). `payment.manage` does not imply `payment.read` (D2). */
export const Codes = Object.freeze({ PAYMENT_READ: 'payment.read', PAYMENT_MANAGE: 'payment.manage' });

const sum = (rows, digits, statuses) =>
  rows.filter((row) => statuses.includes(row.status)).reduce((total, row) => total + (toMinor(row.amount, digits) ?? 0n), 0n);

/**
 * What the backend will still accept for one payment, in minor units (PaymentService.capture/refund):
 * - capture: the payment amount minus captures that succeeded or are awaiting the provider;
 * - refund: captures that succeeded minus refunds that succeeded or are awaiting the provider.
 * Awaiting operations already reserve their amount, so a new attempt can never exceed the authorization.
 */
export function balancesOf(payment) {
  const digits = currencyDigits(payment.currencyCode) ?? 0;
  const reserved = ['succeeded', 'requires_reconciliation'];
  const amount = toMinor(payment.amount, digits) ?? 0n;
  const captured = sum(payment.captures, digits, ['succeeded']);
  const capturable = payment.canceledAt ? 0n : amount - sum(payment.captures, digits, reserved);
  const refundable = captured - sum(payment.refunds, digits, reserved);
  return { digits, captured, capturable: capturable > 0n ? capturable : 0n, refundable: refundable > 0n ? refundable : 0n };
}

/**
 * The amount field's error, or null. `max` is in minor units. Commas are accepted as the decimal mark.
 * @returns {{ error: string|null, value: string|null }} value: the normalized decimal string to send
 */
export function checkAmount(input, { digits, max, currency }) {
  const text = (input ?? '').trim().replace(',', '.');
  if (!text) return { error: 'Enter an amount.', value: null };
  if (!DECIMAL.test(text)) return { error: digits ? 'Enter an amount such as 120000 or 12.50.' : 'Enter a whole amount, such as 120000.', value: null };
  const minor = toMinor(text, digits);
  if (minor === null) return { error: digits ? `${currency} amounts have at most ${digits} decimal places.` : `${currency} amounts have no decimal places.`, value: null };
  if (minor <= 0n) return { error: 'Enter an amount above 0.', value: null };
  if (minor > max) return { error: `Enter at most ${fromMinor(max, digits)} ${currency}.`, value: null };
  return { error: null, value: fromMinor(minor, digits) };
}

/** A fresh Idempotency-Key (the backend accepts 1–200 of `[A-Za-z0-9._:-]`). */
export const newOperationKey = (operation) => `admin-${operation}-${globalThis.crypto.randomUUID()}`;

// --- Labels -----------------------------------------------------------------------------------------------------

/** `payment_collection.status` (V007). */
export const COLLECTION_STATUS = {
  not_paid: { tone: 'neutral', label: 'Not paid' },
  awaiting: { tone: 'info', label: 'Awaiting payment' },
  authorized: { tone: 'info', label: 'Authorized' },
  partially_authorized: { tone: 'warning', label: 'Partly authorized' },
  partially_captured: { tone: 'warning', label: 'Partly captured' },
  completed: { tone: 'success', label: 'Captured' },
  canceled: { tone: 'neutral', label: 'Canceled' },
  failed: { tone: 'danger', label: 'Failed' },
};

export const COD_STATUS = {
  PENDING_COLLECTION: { tone: 'warning', label: 'Awaiting cash on delivery' },
  CAPTURED: { tone: 'success', label: 'Cash collected' },
};

/** A direct transfer's `codStatus` (the store reuses the COD column for any offline provider, E07-T18). */
export const TRANSFER_STATUS = {
  PENDING_COLLECTION: { tone: 'warning', label: 'Awaiting transfer' },
  CAPTURED: { tone: 'success', label: 'Transfer received' },
};

/** `payment_session.status` (V007). */
export const SESSION_STATUS = {
  pending: { tone: 'info', label: 'Pending' },
  pending_authorization: { tone: 'info', label: 'Pending authorization' },
  requires_more: { tone: 'warning', label: 'Needs customer action' },
  authorized: { tone: 'info', label: 'Authorized' },
  captured: { tone: 'success', label: 'Captured' },
  canceled: { tone: 'neutral', label: 'Canceled' },
  error: { tone: 'danger', label: 'Error' },
};

/**
 * Capture and refund rows, and the result of a capture or refund request. `requires_reconciliation` means the
 * provider's answer is not known yet (a timeout): the amount stays reserved until the same request is sent again.
 */
export const OPERATION_STATUS = {
  succeeded: { tone: 'success', label: 'Succeeded' },
  requires_reconciliation: { tone: 'warning', label: 'Awaiting provider' },
  failed: { tone: 'danger', label: 'Declined' },
};

/** A payment has no status column; this is what its timestamps and captures say. */
export function paymentState(payment, balances) {
  if (payment.canceledAt) return { tone: 'neutral', label: 'Canceled' };
  if (payment.capturedAt) return { tone: 'success', label: 'Captured' };
  if (balances.captured > 0n) return { tone: 'warning', label: 'Partly captured' };
  return { tone: 'info', label: 'Authorized' };
}

/** The backend's adapters (`PaymentProviderAdapter.providerId()`); unknown IDs are shown as they are. */
const PROVIDERS = { cod: 'Cash on delivery', vnpay: 'VNPAY', momo: 'MoMo', zalopay: 'ZaloPay', vietqr_direct: 'Bank transfer (VietQR)' };
export const providerName = (id) => (id ? PROVIDERS[id] ?? id : '');

/** Whether a capture or refund is waiting for the provider, so staff may ask it (TASK-044). */
export const isAwaitingProvider = (operation) => operation?.status === 'requires_reconciliation';

/** Toast for the answer of a reconcile call: settled, declined (amount released) or still waiting. */
export function reconcileOutcome(kind, status) {
  const noun = kind === 'refund' ? 'refund' : 'capture';
  if (status === 'succeeded') return { tone: 'success', title: `The ${noun} went through`, body: 'The provider confirmed it. The payment was updated.' };
  if (status === 'failed') return { tone: 'warning', title: `The ${noun} was declined`, body: 'The provider declined it, so the reserved amount was released.' };
  return { tone: 'info', title: 'Still waiting for the provider', body: 'It has not answered yet. Check again later: asking again is safe.' };
}

/** Toast for a failed reconcile call, by status (never by message text). The payments were refreshed either way. */
export function reconcileFailure(error) {
  if (error?.kind === ErrorKind.FORBIDDEN) return { tone: 'danger', title: 'Not allowed', body: 'Checking with the provider needs the payment management permission in this store.' };
  if (error?.kind === ErrorKind.NOT_FOUND) return { tone: 'warning', title: 'Not found in this store', body: 'The payment or the attempt is no longer here. The payments were refreshed.' };
  if (error?.kind === ErrorKind.CONFLICT) return { tone: 'warning', title: 'Could not be checked', body: `${error.message || 'The attempt cannot be checked in its current state.'} The payments were refreshed.` };
  return { tone: 'danger', title: 'No answer from the server', body: 'The attempt may or may not have been settled. Check again: asking is safe.' };
}

/** A direct VietQR transfer collection that staff have not yet confirmed (TASK-048, backend E07-T18). */
export const isDirectTransfer = (collection) => collection?.providerIds?.includes('vietqr_direct') ?? false;
export const awaitsTransfer = (collection) => isDirectTransfer(collection) && collection.codStatus === 'PENDING_COLLECTION' && collection.status !== 'canceled';

/** Toast for the answer of "Confirm transfer received". `replay`: the capture was already on screen. */
export function confirmOutcome(status, replay) {
  if (status === 'succeeded') {
    return replay
      ? { tone: 'info', title: 'Already confirmed', body: 'This transfer was confirmed before. Nothing was recorded twice.' }
      : { tone: 'success', title: 'Transfer confirmed', body: 'The payment was recorded as received.' };
  }
  if (status === 'failed') return { tone: 'warning', title: 'The confirmation was declined', body: 'The transfer was not recorded. Check the payments below.' };
  return { tone: 'info', title: 'Still waiting', body: 'The confirmation has no final answer yet. Use "Check with the provider" on the capture, or confirm again: asking is safe.' };
}
