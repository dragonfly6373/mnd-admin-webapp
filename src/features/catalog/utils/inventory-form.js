// Inventory forms (TASK-007, backend E04-T09). Quantities are exact decimals (BigDecimal, at most 20 integer and 18
// fraction digits): they are validated and sent as strings, never through floating point.
import { IMAGE_URL_PATTERN, LIMITS } from './product-form.js';

const DECIMAL = /^-?\d{1,20}(\.\d{1,18})?$/;
const text = (v) => (v ?? '').trim();

/** "1.50" -> "1.5"; "-0" -> "0". Returns null for anything that is not a decimal. */
export function normalizeDecimal(input) {
  const value = text(input).replace(',', '.');
  if (!DECIMAL.test(value)) return null;
  const negative = value.startsWith('-');
  let [whole, fraction = ''] = value.replace('-', '').split('.');
  whole = whole.replace(/^0+(?=\d)/, '');
  fraction = fraction.replace(/0+$/, '');
  const result = fraction ? `${whole}.${fraction}` : whole;
  return negative && result !== '0' ? `-${result}` : result;
}

/** Compares two decimal strings or numbers exactly. */
export function sameQuantity(a, b) {
  return normalizeDecimal(String(a)) === normalizeDecimal(String(b));
}

/**
 * The quantity error for a field, or null. `sign`: 'positive' (> 0), 'non-negative' (≥ 0), 'non-zero' (signed).
 */
export function quantityError(input, sign) {
  const value = normalizeDecimal(input);
  if (value === null) return 'Enter a number, such as 12 or 2.5.';
  if (sign === 'positive' && (value.startsWith('-') || value === '0')) return 'Enter a number above 0.';
  if (sign === 'non-negative' && value.startsWith('-')) return 'Enter 0 or more.';
  if (sign === 'non-zero' && value === '0') return 'Enter a change other than 0.';
  return null;
}

// --- Inventory items ---------------------------------------------------------------------------------------------

const ITEM_TEXT = ['sku', 'title', 'unitOfMeasure', 'originCountry', 'hsCode', 'midCode', 'material'];
export const ITEM_DIMENSIONS = Object.freeze(['weight', 'length', 'height', 'width']);

/** `linked`: a new item created already linked to a variant, with its quantity per unit (TASK-024). */
export function toItemDraft(item, { linked = false } = {}) {
  const draft = { description: item?.description ?? '', thumbnail: item?.thumbnail ?? '', requiresShipping: item?.requiresShipping ?? true };
  if (linked) draft.requiredQuantity = '1';
  for (const key of ITEM_TEXT) draft[key] = item?.[key] ?? '';
  for (const key of ITEM_DIMENSIONS) draft[key] = item?.[key] === null || item?.[key] === undefined ? '' : String(item[key]);
  return draft;
}

/**
 * `link` `{ productId, variantId }` adds `variant` with the draft's quantity per unit (backend E04-T12 Q1): the item is
 * created linked to that variant and belongs to the product's owner.
 */
export function createItemBody(draft, link = null) {
  const body = { requiresShipping: draft.requiresShipping };
  for (const key of [...ITEM_TEXT, 'description', 'thumbnail']) if (text(draft[key])) body[key] = text(draft[key]);
  for (const key of ITEM_DIMENSIONS) if (text(draft[key])) body[key] = Number(draft[key]);
  if (link) body.variant = { productId: link.productId, variantId: link.variantId, requiredQuantity: normalizeDecimal(draft.requiredQuantity) };
  return body;
}

/** Backend field paths of an item create (`variant.requiredQuantity` -> the quantity field). */
export const itemFieldFor = (path) => (path.startsWith('variant') ? 'requiredQuantity' : path.split(/[[.]/)[0]);

/** Only what changed, or null. "" clears a text field; dimensions cannot be cleared. */
export function updateItemBody(item, draft) {
  const body = {};
  if (draft.requiresShipping !== item.requiresShipping) body.requiresShipping = draft.requiresShipping;
  for (const key of [...ITEM_TEXT, 'description', 'thumbnail']) if (text(draft[key]) !== (item[key] ?? '')) body[key] = text(draft[key]);
  for (const key of ITEM_DIMENSIONS) if (text(draft[key]) && Number(draft[key]) !== item[key]) body[key] = Number(draft[key]);
  return Object.keys(body).length ? body : null;
}

export function validateItem(draft, item = null) {
  const errors = {};
  for (const key of ITEM_TEXT) if (text(draft[key]).length > LIMITS.text) errors[key] = `Use at most ${LIMITS.text} characters.`;
  if (text(draft.description).length > LIMITS.description) errors.description = `Use at most ${LIMITS.description} characters.`;
  const thumbnail = text(draft.thumbnail);
  if (thumbnail && (!IMAGE_URL_PATTERN.test(thumbnail) || thumbnail.length > LIMITS.url)) errors.thumbnail = 'Enter an https:// address.';
  if (draft.requiredQuantity !== undefined) {
    const quantity = quantityError(draft.requiredQuantity, 'positive');
    if (quantity) errors.requiredQuantity = quantity;
  }
  for (const key of ITEM_DIMENSIONS) {
    const value = text(draft[key]);
    if (!value) {
      if (item && item[key] !== null && item[key] !== undefined) errors[key] = 'A saved value cannot be removed. Enter 0 instead.';
    } else if (!/^\d+$/.test(value) || Number(value) > 2147483647) errors[key] = 'Enter a whole number of 0 or more.';
  }
  return errors;
}

// --- Stock adjustments --------------------------------------------------------------------------------------------

/**
 * `POST …/adjustments` body. `direction` 'add' | 'remove' turns the typed amount into the signed delta; the stocked
 * quantity on screen is sent as `expectedStockedQuantity`, so a count made from a stale screen is refused (`409`).
 */
export function adjustmentBody({ direction, amount, reason, note }, stockedOnScreen) {
  const value = normalizeDecimal(amount);
  const body = { quantity: direction === 'remove' ? `-${value}` : value, reason };
  if (text(note)) body.note = text(note);
  if (stockedOnScreen !== undefined && stockedOnScreen !== null) body.expectedStockedQuantity = normalizeDecimal(String(stockedOnScreen));
  return body;
}

/** Stock after the change, as a number for display (the backend computes the exact value). */
export function resultingStock(stocked, { direction, amount }) {
  const value = Number(normalizeDecimal(amount));
  if (!Number.isFinite(value)) return null;
  return Number(stocked) + (direction === 'remove' ? -value : value);
}

export function validateAdjustment(draft, stocked) {
  const errors = {};
  const amountError = quantityError(draft.amount, 'positive');
  if (amountError) errors.amount = amountError;
  else if (resultingStock(stocked, draft) < 0) errors.amount = 'Stock cannot go below 0.';
  if (!draft.reason) errors.reason = 'Choose a reason.';
  if (draft.reason === 'other' && !text(draft.note)) errors.note = 'Explain the change when the reason is Other.';
  if (text(draft.note).length > 500) errors.note = 'Use at most 500 characters.';
  return errors;
}

// --- Stock locations ----------------------------------------------------------------------------------------------

export const ADDRESS_FIELDS = Object.freeze(['address1', 'address2', 'company', 'city', 'province', 'provinceId', 'districtId', 'wardId', 'postalCode', 'countryCode', 'phone']);

export function toLocationDraft(location) {
  const draft = { name: location?.name ?? '' };
  for (const key of ADDRESS_FIELDS) draft[key] = location?.address?.[key] ?? (key === 'countryCode' && !location ? 'VN' : '');
  return draft;
}

/** Whether the draft has any address field filled in. */
const hasAddress = (draft) => ADDRESS_FIELDS.some((key) => text(draft[key]) && !(key === 'countryCode' && !text(draft.address1)));

export function createLocationBody(draft) {
  const body = { name: text(draft.name) };
  if (hasAddress(draft)) {
    body.address = {};
    for (const key of ADDRESS_FIELDS) if (text(draft[key])) body.address[key] = key === 'countryCode' ? text(draft[key]).toUpperCase() : text(draft[key]);
  }
  return body;
}

/**
 * Only what changed, or null. A location without an address gets a whole one; an existing address sends only the
 * changed fields ("" clears an optional one).
 */
export function updateLocationBody(location, draft) {
  const body = {};
  if (text(draft.name) !== location.name) body.name = text(draft.name);
  if (!location.address) {
    if (hasAddress(draft)) body.address = createLocationBody(draft).address;
  } else {
    const address = {};
    for (const key of ADDRESS_FIELDS) {
      const value = key === 'countryCode' ? text(draft[key]).toUpperCase() : text(draft[key]);
      if (value !== (location.address[key] ?? '')) address[key] = value;
    }
    if (Object.keys(address).length) body.address = address;
  }
  return Object.keys(body).length ? body : null;
}

export function validateLocation(draft, location = null) {
  const errors = {};
  if (!text(draft.name)) errors.name = 'Enter a name.';
  for (const key of ['name', ...ADDRESS_FIELDS]) if (!errors[key] && text(draft[key]).length > LIMITS.text) errors[key] = `Use at most ${LIMITS.text} characters.`;
  const needsAddress = hasAddress(draft) || Boolean(location?.address);
  if (needsAddress) {
    if (!text(draft.address1)) errors.address1 = 'Enter the street address, or clear every address field.';
    if (!/^[A-Za-z]{2}$/.test(text(draft.countryCode))) errors.countryCode = 'Enter a two-letter country code, such as VN.';
  }
  return errors;
}

/** "address.address1" -> "address1". */
export const locationFieldFor = (path) => path.replace(/^address\./, '').split(/[[.]/)[0];

/** One line for a location's address. */
export function addressLine(address) {
  if (!address) return '';
  return [address.address1, address.address2, address.city, address.province, address.countryCode].filter(Boolean).join(', ');
}
