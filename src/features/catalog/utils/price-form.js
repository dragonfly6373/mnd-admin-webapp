// Variant base prices (TASK-008 slice 1, backend E04-T13 `StaffVariantPricesRequest`/`StaffVariantPrices` at
// a5705e1, pricing E05-T10 `PriceSetWriteService`). The `PUT` replaces every base price of the variant. An empty list
// removes them all, and an unpriced variant is hidden from storefront listings (backend ADR-057). Amounts are exact
// decimals at the currency's precision and quantity bounds are exact decimals: both are checked and sent as
// strings, never through floating point (RULES §9). The backend checks everything again and is final.
import { currencyDigits, DECIMAL, fromMinor, normalizeCurrencyCode, toMinor } from '@common/utils/money.js';
import { normalizeDecimal, quantityError } from './inventory-form.js';

/** Backend `StaffVariantPricesRequest.MAX_PRICES` and `currencyCode` `@Size(max = 16)`. */
export const MAX_PRICES = 50;
const FIELDS = Object.freeze(['currencyCode', 'amount', 'minQuantity', 'maxQuantity']);
export const PRICE_FIELD_LABELS = Object.freeze({ currencyCode: 'currency', amount: 'amount', minQuantity: 'minimum quantity', maxQuantity: 'maximum quantity' });

const text = (value) => (value === null || value === undefined ? '' : String(value).trim());
let nextKey = 0;
const newKey = () => `price-${(nextKey += 1)}`;

/**
 * The currency's precision: the store setting's `precision` when the store supports it, otherwise the ISO default.
 * @param {Map<string, number>} precisions  code -> precision from the store settings
 */
export const digitsFor = (precisions, currency) => precisions.get(currency) ?? currencyDigits(currency);

/** A blank row for a new price. */
export const newPriceRow = (currencyCode = '') => ({ key: newKey(), currencyCode, amount: '', minQuantity: '', maxQuantity: '' });

/** Saved prices (amounts as JSON numbers or strings) -> editable rows, with amounts at the currency's precision. */
export function toPriceRows(prices, precisions = new Map()) {
  return (prices ?? []).map((price) => {
    const digits = digitsFor(precisions, price.currencyCode);
    const minor = digits === null ? null : toMinor(price.amount, digits);
    return {
      key: newKey(),
      currencyCode: price.currencyCode,
      amount: minor === null ? text(price.amount) : fromMinor(minor, digits),
      minQuantity: text(price.minQuantity),
      maxQuantity: text(price.maxQuantity),
    };
  });
}

/** What the rows say, ignoring keys and spacing, so a draft can be compared with the saved prices. */
export const priceSignature = (rows) => JSON.stringify(rows.map((row) => FIELDS.map((f) => (f === 'currencyCode' ? text(row[f]).toUpperCase() : text(row[f])))));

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

/** Inclusive ranges with open ends (null), as pricing compares them. */
function overlaps(a, b) {
  const startsBeforeEnd = a.min === null || b.max === null || compareDecimal(a.min, b.max) <= 0;
  const endsAfterStart = b.min === null || a.max === null || compareDecimal(b.min, a.max) <= 0;
  return startsBeforeEnd && endsAfterStart;
}

/** The error key of one row's field: "prices.2.amount". */
export const errorKey = (index, field) => `prices.${index}.${field}`;

function checkBound(value, key, errors) {
  if (!text(value)) return null;
  const problem = quantityError(value, 'non-negative');
  if (problem) {
    errors[key] = problem === 'Enter 0 or more.' ? 'Enter a quantity of 0 or more.' : 'Enter a quantity, such as 10 or 2.5.';
    return null;
  }
  return normalizeDecimal(value);
}

/**
 * Checks the rows the way the backend does: a known-shape currency, an amount of 0 or more that is exact at the
 * currency's precision, optional inclusive quantity bounds with minimum ≤ maximum, and no two prices in the same
 * currency whose quantity ranges overlap.
 * @returns {{ errors: Record<string, string>, body: { prices: object[] } | null }}
 */
export function checkPrices(rows, precisions = new Map()) {
  const errors = {};
  if (rows.length > MAX_PRICES) errors.prices = `Enter at most ${MAX_PRICES} prices.`;
  const checked = [];
  rows.forEach((row, index) => {
    const key = (field) => errorKey(index, field);
    // Backend ADR-065: send the canonical upper-case code; pricing refuses anything else with invalidCurrencyCode.
    const typed = text(row.currencyCode);
    const currency = normalizeCurrencyCode(typed) ?? typed.toUpperCase();
    let digits = null;
    if (!currency) errors[key('currencyCode')] = 'Choose a currency.';
    else if (normalizeCurrencyCode(typed) === null || (digits = digitsFor(precisions, currency)) === null) errors[key('currencyCode')] = 'Enter a three-letter currency code, such as VND.';

    const amountText = text(row.amount).replace(',', '.');
    let amount = null;
    if (!amountText) errors[key('amount')] = 'Enter an amount.';
    else if (!DECIMAL.test(amountText)) errors[key('amount')] = amountText.startsWith('-') ? 'Enter an amount of 0 or more.' : 'Enter an amount, such as 120000 or 12.50.';
    else if (digits !== null) {
      const minor = toMinor(amountText, digits);
      if (minor === null) errors[key('amount')] = digits ? `${currency} amounts have at most ${digits} decimal places.` : `${currency} amounts have no decimal places.`;
      else amount = fromMinor(minor, digits);
    }

    const min = checkBound(row.minQuantity, key('minQuantity'), errors);
    const max = checkBound(row.maxQuantity, key('maxQuantity'), errors);
    if (min !== null && max !== null && compareDecimal(min, max) > 0) errors[key('minQuantity')] = 'The minimum cannot be above the maximum.';
    checked.push({ index, currency, amount, min, max });
  });

  // Overlaps only between rows that are otherwise valid, reported on the later row (as pricing does).
  const valid = checked.filter((c) => !FIELDS.some((f) => errors[errorKey(c.index, f)]));
  valid.forEach((c, i) => {
    const earlier = valid.slice(0, i).find((e) => e.currency === c.currency && overlaps(e, c));
    if (earlier) errors[errorKey(c.index, 'minQuantity')] = `Overlaps the quantities of price ${earlier.index + 1} in ${c.currency}. Set minimum and maximum quantities that do not overlap.`;
  });

  if (Object.keys(errors).length) return { errors, body: null };
  return {
    errors,
    body: {
      prices: checked.map(({ currency, amount, min, max }) => ({
        currencyCode: currency,
        amount,
        ...(min !== null && { minQuantity: min }),
        ...(max !== null && { maxQuantity: max }),
      })),
    },
  };
}

/**
 * Backend paths -> error keys: "prices[2].amount" -> "prices.2.amount"; "prices[2]" (an overlap) -> its minimum
 * quantity; anything else -> "prices".
 */
export function priceFieldFor(path) {
  const match = /^prices\[(\d+)\](?:\.(\w+))?$/.exec(path);
  if (!match) return 'prices';
  const [, index, field] = match;
  return errorKey(Number(index), FIELDS.includes(field) ? field : 'minQuantity');
}
