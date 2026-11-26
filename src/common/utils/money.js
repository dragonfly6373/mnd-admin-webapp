// Exact money values (TASK-012, shared since TASK-008). Amounts are BigDecimal on the backend, in major units at the
// currency's standard fraction digits. Check them and send them as decimal strings, and compare them as scaled
// BigInts. Never put them through floating point. Formatting for display is in `format.js`.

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
