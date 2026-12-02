// Exact money values (TASK-012, shared since TASK-008). Amounts are BigDecimal on the backend, in major units at the
// currency's standard fraction digits. Check them and send them as decimal strings, and compare them as scaled
// BigInts. Never put them through floating point. Formatting for display is in `format.js`.

/** A canonical ISO 4217 code: three ASCII letters, upper case (backend ADR-065 D1). */
export const CURRENCY_CODE = /^[A-Z]{3}$/;

/**
 * A typed or received currency code in the backend's canonical form (ADR-065 D2: trim, upper-case, `[A-Z]{3}`),
 * or null when it is not three letters. Send codes through this. Responses from configuration reads (store
 * settings, regions, prices) are already canonical; order and payment snapshots may not be (ADR-065 D5).
 */
export function normalizeCurrencyCode(code) {
  const normalized = code === null || code === undefined ? '' : String(code).trim().toUpperCase();
  return CURRENCY_CODE.test(normalized) ? normalized : null;
}

/** Whether two codes name the same currency, ignoring case and spacing. False when either is not a code. */
export function sameCurrency(a, b) {
  const x = normalizeCurrencyCode(a);
  return x !== null && x === normalizeCurrencyCode(b);
}

/**
 * The currency's standard fraction digits (VND 0, USD 2, KWD 3), as the backend's `Currency.getDefaultFractionDigits`
 * applies them. Intl knows the same ISO 4217 table. Null for a code Intl rejects.
 */
export function currencyDigits(currency) {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency: currency.toUpperCase() }).resolvedOptions().maximumFractionDigits;
  } catch {
    return null;
  }
}

export const DECIMAL = /^\d{1,20}(\.\d{1,18})?$/;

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

/** Exact comparison of two non-negative decimal strings: -1, 0 or 1. */
export function compareDecimal(a, b) {
  const scale = Math.max((a.split('.')[1] ?? '').length, (b.split('.')[1] ?? '').length);
  const scaled = (v) => {
    const [whole, fraction = ''] = v.split('.');
    return BigInt(whole + fraction.padEnd(scale, '0'));
  };
  const [x, y] = [scaled(a), scaled(b)];
  return x === y ? 0 : x < y ? -1 : 1;
}
