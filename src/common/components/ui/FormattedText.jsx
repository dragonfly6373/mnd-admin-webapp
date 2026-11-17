import { formatDate, formatMoney, formatQuantity } from '../../utils/format.js';

/** Money with tabular digits, e.g. <MoneyText amount={1200000} currency="VND" /> -> "1.200.000 ₫". */
export function MoneyText({ amount, currency, digits, locale }) {
  return <span className="text-numeric">{formatMoney(amount, currency, { digits, locale })}</span>;
}

export function QuantityText({ value, locale }) {
  return <span className="text-numeric">{formatQuantity(value, { locale })}</span>;
}

/** A <time> element with a machine-readable dateTime and a localized label. */
export function DateText({ value, locale, dateStyle, timeStyle }) {
  const date = value instanceof Date ? value : new Date(value);
  const valid = value != null && !Number.isNaN(date.getTime());
  return valid ? (
    <time dateTime={date.toISOString()}>{formatDate(date, { locale, dateStyle, timeStyle })}</time>
  ) : (
    <span>{formatDate(value)}</span>
  );
}
