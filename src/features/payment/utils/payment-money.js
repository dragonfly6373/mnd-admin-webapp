// Exact money arithmetic and labels for staff payment operations (TASK-012, backend E07-T11/E07-T12).
// Amounts are BigDecimal on the backend, in major units at the currency's standard fraction digits. They are
// validated and sent as decimal strings and compared as scaled BigInts, never through floating point.

/** Backend permission codes (E07-T11 V044, E07-T12 V046). `payment.manage` does not imply `payment.read` (D2). */
export const Codes = Object.freeze({ PAYMENT_READ: 'payment.read', PAYMENT_MANAGE: 'payment.manage' });

/**
 * The currency's standard fraction digits (VND 0, USD 2, KWD 3), as the backend's `Currency.getDefaultFractionDigits`
 * applies them. Intl knows the same ISO 4217 table.
 */
export function currencyDigits(currency) {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency: currency.toUpperCase() }).resolvedOptions().maximumFractionDigits;
  } catch {
    return null;
  }
}

const DECIMAL = /^\d{1,20}(\.\d{1,18})?$/;

/** A decimal (number from JSON, or string) as a BigInt in minor units, or null when it is not exact at `digits`. */
export function toMinor(value, digits) {
  if (value === null || value === undefined) return null;
  // JSON numbers for BigDecimal arrive as plain decimals ("1250000", "12.5"); exponent forms are not exact here.
  const text = typeof value === 'number' ? (Number.isFinite(value) ? String(value) : '') : String(value).trim();
  if (!DECIMAL.test(text)) return null;
  const [whole, fraction = ''] = text.split('.');
  const trimmed = fraction.replace(/0+$/, '');
  if (trimmed.length > digits) return null;
  return BigInt(whole + trimmed.padEnd(digits, '0'));
}

/** Minor units back to a plain decimal string at `digits` ("1250000", "12.50"). */
export function fromMinor(minor, digits) {
  const negative = minor < 0n;
  const text = (negative ? -minor : minor).toString().padStart(digits + 1, '0');
  const result = digits ? `${text.slice(0, -digits)}.${text.slice(-digits)}` : text;
  return negative ? `-${result}` : result;
}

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
const PROVIDERS = { cod: 'Cash on delivery', vnpay: 'VNPAY', momo: 'MoMo', zalopay: 'ZaloPay' };
export const providerName = (id) => (id ? PROVIDERS[id] ?? id : '');
