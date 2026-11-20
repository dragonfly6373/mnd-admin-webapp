// Variant form (TASK-007, backend E04-T08 S3 `StaffVariantCreateRequest`/`StaffVariantUpdateRequest`).
import { DIMENSIONS, IMAGE_URL_PATTERN, LIMITS } from './product-form.js';

const CODES = Object.freeze(['sku', 'barcode', 'ean', 'upc']);
const CUSTOMS = Object.freeze(['originCountry', 'hsCode', 'midCode', 'material']);
const text = (value) => (value ?? '').trim();
const numberText = (value) => (value === null || value === undefined ? '' : String(value));

/** The variant's selected value per option: `{ [optionId]: valueId }`. */
export function selectionByOption(product, variant) {
  const selection = {};
  const selected = new Set((variant?.options ?? []).map((v) => v.id));
  for (const option of product.options) {
    const value = option.values.find((v) => selected.has(v.id));
    selection[option.id] = value?.id ?? '';
  }
  return selection;
}

export function toVariantDraft(product, variant) {
  const draft = {
    title: variant?.title ?? '',
    manageInventory: variant?.manageInventory ?? true,
    allowBackorder: variant?.allowBackorder ?? false,
    rank: numberText(variant?.rank),
    thumbnail: variant?.thumbnail ?? '',
    selection: selectionByOption(product, variant),
  };
  for (const key of [...CODES, ...CUSTOMS]) draft[key] = variant?.[key] ?? '';
  for (const key of DIMENSIONS) draft[key] = numberText(variant?.[key]);
  return draft;
}

const selectedIds = (draft) => Object.values(draft.selection).filter(Boolean);

export function createVariantBody(draft) {
  const body = { title: text(draft.title), manageInventory: draft.manageInventory, allowBackorder: draft.allowBackorder };
  for (const key of [...CODES, ...CUSTOMS, 'thumbnail']) if (text(draft[key])) body[key] = text(draft[key]);
  if (text(draft.rank)) body.rank = Number(draft.rank);
  for (const key of DIMENSIONS) if (text(draft[key])) body[key] = Number(draft[key]);
  const ids = selectedIds(draft);
  if (ids.length) body.optionValueIds = ids;
  return body;
}

/** Only what changed, or null. "" clears a code, a customs field or the thumbnail; the selection is sent whole. */
export function updateVariantBody(product, variant, draft) {
  const body = {};
  if (text(draft.title) !== variant.title) body.title = text(draft.title);
  if (draft.manageInventory !== variant.manageInventory) body.manageInventory = draft.manageInventory;
  if (draft.allowBackorder !== variant.allowBackorder) body.allowBackorder = draft.allowBackorder;
  for (const key of [...CODES, ...CUSTOMS, 'thumbnail']) if (text(draft[key]) !== (variant[key] ?? '')) body[key] = text(draft[key]);
  if (text(draft.rank) && Number(draft.rank) !== variant.rank) body.rank = Number(draft.rank);
  for (const key of DIMENSIONS) if (text(draft[key]) && Number(draft[key]) !== variant[key]) body[key] = Number(draft[key]);
  const before = Object.values(selectionByOption(product, variant)).filter(Boolean);
  const after = selectedIds(draft);
  if (before.length !== after.length || before.some((id) => !after.includes(id))) body.optionValueIds = after;
  return Object.keys(body).length ? body : null;
}

/** @returns {Record<string, string>} field -> message */
export function validateVariant(draft, variant = null) {
  const errors = {};
  if (!text(draft.title)) errors.title = 'Enter a title.';
  for (const key of ['title', ...CODES, ...CUSTOMS]) {
    if (!errors[key] && text(draft[key]).length > LIMITS.text) errors[key] = `Use at most ${LIMITS.text} characters.`;
  }
  const rank = text(draft.rank);
  if (rank && !/^\d+$/.test(rank)) errors.rank = 'Enter a whole number of 0 or more.';
  else if (!rank && variant && variant.rank !== null && variant.rank !== undefined) errors.rank = 'A saved position cannot be removed. Enter 0 instead.';
  const thumbnail = text(draft.thumbnail);
  if (thumbnail && (!IMAGE_URL_PATTERN.test(thumbnail) || thumbnail.length > LIMITS.url)) errors.thumbnail = 'Enter an https:// address.';
  for (const key of DIMENSIONS) {
    const value = text(draft[key]);
    if (!value) {
      if (variant && variant[key] !== null && variant[key] !== undefined) errors[key] = 'A saved value cannot be removed. Enter 0 instead.';
    } else if (!Number.isFinite(Number(value)) || Number(value) < 0) errors[key] = 'Enter a number of 0 or more.';
  }
  return errors;
}

/** "optionValueIds[0]" -> "selection". */
export function variantFieldFor(path) {
  const field = path.split(/[[.]/)[0];
  return field === 'optionValueIds' ? 'selection' : field;
}

/** "Size: M · Colour: Red" for a variant's selected values. */
export function describeSelection(product, variant) {
  const selected = new Set((variant.options ?? []).map((v) => v.id));
  return product.options
    .map((option) => {
      const value = option.values.find((v) => selected.has(v.id));
      return value ? `${option.title}: ${value.value}` : null;
    })
    .filter(Boolean)
    .join(' · ');
}
