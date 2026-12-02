// Price list header, rules and prices (TASK-008 slice 2, backend E05-T11 `StaffPriceListRequest`,
// `StaffPriceListPricesRequest`). Amounts and quantities are exact decimals, checked and sent as strings (RULES §9).
import { compareDecimal, currencyDigits, DECIMAL, fromMinor, normalizeCurrencyCode, toMinor } from '@common/utils/money.js';
import { ATTRIBUTE, ATTRIBUTE_HELP, errorKey, fromLocalInput, joinValues, newKey, RULE_MAX, splitValues, textOrNull, toLocalInput, VALUES_MAX, windowError } from './pricing-form.js';

export const TITLE_MAX = 255;
export const DESCRIPTION_MAX = 2000;
export const MAX_PRICES = 500;
const text = (v) => (v === null || v === undefined ? '' : String(v).trim());

export const newRule = () => ({ key: newKey('rule'), attribute: '', values: '' });
export const newPriceRow = (currencyCode = '') => ({ key: newKey('lp'), priceSetId: '', currencyCode, amount: '', minQuantity: '', maxQuantity: '' });

/** A saved price list (or nothing, for a new one) -> the header form. */
export function toHeader(detail) {
  return {
    title: detail?.title ?? '',
    description: detail?.description ?? '',
    type: detail?.type ?? 'sale',
    status: detail?.status ?? 'draft',
    startsAt: toLocalInput(detail?.startsAt),
    endsAt: toLocalInput(detail?.endsAt),
    rules: (detail?.rules ?? []).map((r) => ({ key: newKey('rule'), attribute: r.attribute, values: joinValues(r.values) })),
  };
}

/** What the header says, ignoring keys and spacing, so a draft can be compared with the saved one. */
export const headerSignature = (h) =>
  JSON.stringify([text(h.title), text(h.description), h.type, h.status, h.startsAt, h.endsAt, h.rules.map((r) => [text(r.attribute), splitValues(r.values)])]);

/** @returns {{ errors: Record<string, string>, body: object | null }} */
export function checkHeader(h) {
  const errors = {};
  const title = text(h.title);
  if (!title) errors.title = 'Enter a title.';
  else if (title.length > TITLE_MAX) errors.title = `Use at most ${TITLE_MAX} characters.`;
  if (text(h.description).length > DESCRIPTION_MAX) errors.description = `Use at most ${DESCRIPTION_MAX} characters.`;
  const window = windowError(h.startsAt, h.endsAt);
  if (window) errors[h.startsAt && !fromLocalInput(h.startsAt) ? 'startsAt' : 'endsAt'] = window;
  if (h.rules.length > RULE_MAX) errors.rules = `Use at most ${RULE_MAX} rules.`;
  const seen = new Set();
  h.rules.forEach((rule, index) => {
    const attribute = text(rule.attribute);
    if (!ATTRIBUTE.test(attribute)) errors[errorKey('rules', index, 'attribute')] = attribute ? ATTRIBUTE_HELP : 'Enter an attribute.';
    else if (seen.has(attribute)) errors[errorKey('rules', index, 'attribute')] = 'Each attribute can have only one rule.';
    seen.add(attribute);
    const values = splitValues(rule.values);
    if (!values.length) errors[errorKey('rules', index, 'values')] = 'Enter at least one value.';
    else if (values.length > VALUES_MAX) errors[errorKey('rules', index, 'values')] = `Use at most ${VALUES_MAX} values.`;
    else if (values.some((v) => v.length > 255)) errors[errorKey('rules', index, 'values')] = 'Each value has at most 255 characters.';
  });
  if (Object.keys(errors).length) return { errors, body: null };
  return {
    errors,
    body: {
      title,
      description: textOrNull(h.description),
      type: h.type,
      status: h.status,
      startsAt: fromLocalInput(h.startsAt),
      endsAt: fromLocalInput(h.endsAt),
      rules: h.rules.map((r) => ({ attribute: text(r.attribute), values: splitValues(r.values) })),
    },
  };
}

/** Saved prices without price rules -> editable rows (prices with rules are shown read-only and never sent). */
export function toPriceRows(prices, precisions = new Map()) {
  return (prices ?? [])
    .filter((p) => !p.hasRules)
    .map((p) => {
      const digits = precisions.get(p.currencyCode) ?? currencyDigits(p.currencyCode);
      const minor = digits === null ? null : toMinor(p.amount, digits);
      return {
        key: newKey('lp'),
        priceSetId: p.priceSetId,
        currencyCode: p.currencyCode,
        amount: minor === null ? text(p.amount) : fromMinor(minor, digits),
        minQuantity: text(p.minQuantity),
        maxQuantity: text(p.maxQuantity),
      };
    });
}

const FIELDS = ['priceSetId', 'currencyCode', 'amount', 'minQuantity', 'maxQuantity'];
export const priceSignature = (rows) => JSON.stringify(rows.map((r) => FIELDS.map((f) => (f === 'currencyCode' ? text(r[f]).toUpperCase() : text(r[f])))));
export const PRICE_FIELD_LABELS = { priceSetId: 'price set', currencyCode: 'currency', amount: 'amount', minQuantity: 'minimum quantity', maxQuantity: 'maximum quantity' };

function bound(value, key, errors) {
  const v = text(value).replace(',', '.');
  if (!v) return null;
  if (!DECIMAL.test(v)) {
    errors[key] = v.startsWith('-') ? 'Enter a quantity of 0 or more.' : 'Enter a quantity, such as 10 or 2.5.';
    return null;
  }
  return v.replace(/^0+(?=\d)/, '').replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
}

function overlaps(a, b) {
  const startsBeforeEnd = a.min === null || b.max === null || compareDecimal(a.min, b.max) <= 0;
  const endsAfterStart = b.min === null || a.max === null || compareDecimal(b.min, a.max) <= 0;
  return startsBeforeEnd && endsAfterStart;
}

/**
 * Checks the rows as the backend does: a price set, a registry currency, an amount of 0 or more exact at the
 * currency's precision, inclusive bounds with minimum ≤ maximum, and no overlapping ranges for one price set and
 * currency.
 * @returns {{ errors: Record<string, string>, body: { prices: object[] } | null }}
 */
export function checkPrices(rows, precisions = new Map()) {
  const errors = {};
  if (rows.length > MAX_PRICES) errors.prices = `Use at most ${MAX_PRICES} prices.`;
  const checked = [];
  rows.forEach((row, index) => {
    const key = (f) => errorKey('prices', index, f);
    const priceSetId = text(row.priceSetId);
    if (!priceSetId) errors[key('priceSetId')] = 'Enter a price set ID.';
    else if (priceSetId.length > 255) errors[key('priceSetId')] = 'Use at most 255 characters.';
    const typed = text(row.currencyCode);
    const currency = normalizeCurrencyCode(typed);
    let digits = null;
    if (!typed) errors[key('currencyCode')] = 'Choose a currency.';
    else if (currency === null || (digits = precisions.get(currency) ?? currencyDigits(currency)) === null) errors[key('currencyCode')] = 'Enter a three-letter currency code, such as VND.';
    const amountText = text(row.amount).replace(',', '.');
    let amount = null;
    if (!amountText) errors[key('amount')] = 'Enter an amount.';
    else if (!DECIMAL.test(amountText)) errors[key('amount')] = amountText.startsWith('-') ? 'Enter an amount of 0 or more.' : 'Enter an amount, such as 120000 or 12.50.';
    else if (digits !== null) {
      const minor = toMinor(amountText, digits);
      if (minor === null) errors[key('amount')] = digits ? `${currency} amounts have at most ${digits} decimal places.` : `${currency} amounts have no decimal places.`;
      else amount = fromMinor(minor, digits);
    }
    const min = bound(row.minQuantity, key('minQuantity'), errors);
    const max = bound(row.maxQuantity, key('maxQuantity'), errors);
    if (min !== null && max !== null && compareDecimal(min, max) > 0) errors[key('minQuantity')] = 'The minimum cannot be above the maximum.';
    checked.push({ index, priceSetId, currency, amount, min, max });
  });
  const valid = checked.filter((c) => !FIELDS.some((f) => errors[errorKey('prices', c.index, f)]));
  valid.forEach((c, i) => {
    const earlier = valid.slice(0, i).find((e) => e.priceSetId === c.priceSetId && e.currency === c.currency && overlaps(e, c));
    if (earlier) errors[errorKey('prices', c.index, 'minQuantity')] = `Overlaps the quantities of price ${earlier.index + 1} for the same price set and currency.`;
  });
  if (Object.keys(errors).length) return { errors, body: null };
  return {
    errors,
    body: {
      prices: checked.map((c) => ({
        priceSetId: c.priceSetId,
        currencyCode: c.currency,
        amount: c.amount,
        ...(c.min === null ? {} : { minQuantity: c.min }),
        ...(c.max === null ? {} : { maxQuantity: c.max }),
      })),
    },
  };
}
