// Display formatting (Plan 6). Pure functions over Intl; React wrappers are in components/ui/FormattedText.jsx.
// Numbers and money use the store's region (vi-VN: "1.200.000 ₫") until store context (TASK-009) provides it.
// Dates follow the interface language (English: "17 Nov 2026"), not the store region.
// Money amounts are major units (e.g. 1200000 VND, 12.5 USD) as numbers or decimal strings.

export const DEFAULT_LOCALE = 'vi-VN';
export const UI_LOCALE = 'en-GB';
const EMPTY = '—';

const toNumber = (value) => (typeof value === 'string' && value.trim() !== '' ? Number(value) : value);

/**
 * @param {number|string} amount
 * @param {string} currency  ISO 4217, e.g. "VND"
 * @param {{ locale?: string, digits?: number }} [options]  digits: the currency's decimal_digits from storeconfig
 */
export function formatMoney(amount, currency, { locale = DEFAULT_LOCALE, digits } = {}) {
  const n = toNumber(amount);
  if (typeof n !== 'number' || !Number.isFinite(n) || !currency) return EMPTY;
  const options = { style: 'currency', currency };
  if (digits !== undefined) Object.assign(options, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return new Intl.NumberFormat(locale, options).format(n);
}

export function formatQuantity(value, { locale = DEFAULT_LOCALE } = {}) {
  const n = toNumber(value);
  return typeof n === 'number' && Number.isFinite(n) ? new Intl.NumberFormat(locale).format(n) : EMPTY;
}

/** @param {string|number|Date} value  ISO string, epoch ms or Date */
export function formatDate(value, { locale = UI_LOCALE, dateStyle = 'medium', timeStyle } = {}) {
  const date = value instanceof Date ? value : new Date(value);
  if (value == null || Number.isNaN(date.getTime())) return EMPTY;
  return new Intl.DateTimeFormat(locale, { dateStyle, timeStyle }).format(date);
}
