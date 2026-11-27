// Product form (TASK-007, backend E04-T08 S3): create and edit share one draft. Limits mirror the backend's
// `StaffProductCreateRequest`/`StaffProductUpdateRequest` and `CatalogInputRules`, so a request the backend would
// reject is caught before it is sent; the backend still decides.
import { OWNERSHIP_CHOICES } from './ownership.js';

export const LIMITS = Object.freeze({ text: 255, description: 20000, images: 20, url: 2048, options: 10, optionValues: 100, links: 50 });
export const HANDLE_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const IMAGE_URL_PATTERN = /^https:\/\/[^\s/?#@]+([/?#]\S*)?$/;
export const DIMENSIONS = Object.freeze(['weight', 'length', 'height', 'width']);
/** Text fields that an update clears with "". */
const CLEARABLE = Object.freeze(['subtitle', 'description', 'thumbnail', 'originCountry', 'hsCode', 'midCode', 'material']);

const text = (value) => (value ?? '').trim();
const numberText = (value) => (value === null || value === undefined ? '' : String(value));
const sameList = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

/** Option values typed as "S, M, L". */
export const parseValues = (input) => input.split(',').map((v) => v.trim()).filter(Boolean);

/** The product's options as `{ title, values[] }`, values in display order. */
export function productOptions(product) {
  return (product?.options ?? []).map((o) => ({
    title: o.title,
    values: [...o.values].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0)).map((v) => v.value),
  }));
}

/** A new product starts as a draft and discountable; an existing one from its current state. */
export function toProductDraft(product, { ownedOnly = false } = {}) {
  const draft = {
    title: product?.title ?? '',
    handle: product?.handle ?? '',
    subtitle: product?.subtitle ?? '',
    description: product?.description ?? '',
    status: product?.status ?? 'draft',
    thumbnail: product?.thumbnail ?? '',
    giftcard: product?.giftcard ?? false,
    discountable: product?.discountable ?? true,
    originCountry: product?.originCountry ?? '',
    hsCode: product?.hsCode ?? '',
    midCode: product?.midCode ?? '',
    material: product?.material ?? '',
    collectionId: product?.collectionId ?? '',
    categoryIds: (product?.categories ?? []).map((c) => c.id),
    salesChannelIds: [...(product?.salesChannelIds ?? [])],
    images: [...(product?.images ?? [])].sort((a, b) => a.rank - b.rank).map((i) => i.url),
    options: productOptions(product).map((o) => ({ title: o.title, values: o.values.join(', ') })),
  };
  // Create only (TASK-023, backend E04-T12): shared, as before, unless the store chooses to own it. Fixed afterwards.
  // A market stall without the platform code can create only owned products (`ownedOnly`, TASK-026).
  if (!product) draft.ownership = ownedOnly ? OWNERSHIP_CHOICES.OWNED : OWNERSHIP_CHOICES.SHARED;
  for (const key of DIMENSIONS) draft[key] = numberText(product?.[key]);
  return draft;
}

const draftOptions = (draft) => draft.options.map((o) => ({ title: text(o.title), values: parseValues(o.values) })).filter((o) => o.title || o.values.length);

/**
 * `POST /products` body: only what was filled in. An owned product names the current store as `ownerStoreId`, the
 * only owner the backend accepts from store staff (another store is 403); without it the product is shared.
 */
export function createProductBody(draft, storeId) {
  const body = { title: text(draft.title), status: draft.status, giftcard: draft.giftcard, discountable: draft.discountable };
  for (const key of ['handle', 'subtitle', 'description', 'thumbnail', 'originCountry', 'hsCode', 'midCode', 'material', 'collectionId']) {
    if (text(draft[key])) body[key] = text(draft[key]);
  }
  for (const key of DIMENSIONS) if (text(draft[key])) body[key] = Number(draft[key]);
  if (draft.categoryIds.length) body.categoryIds = [...draft.categoryIds];
  if (draft.salesChannelIds.length) body.salesChannelIds = [...draft.salesChannelIds];
  if (draft.images.length) body.images = [...draft.images];
  const options = draftOptions(draft);
  if (options.length) body.options = options;
  if (draft.ownership === OWNERSHIP_CHOICES.OWNED) body.ownerStoreId = storeId;
  return body;
}

/** `PATCH /products/{id}` body with only what changed, or null. Lists are sent whole (they replace the set). */
export function updateProductBody(product, draft) {
  const body = {};
  if (text(draft.title) !== product.title) body.title = text(draft.title);
  if (text(draft.handle) !== product.handle) body.handle = text(draft.handle);
  if (draft.status !== product.status) body.status = draft.status;
  if (draft.giftcard !== product.giftcard) body.giftcard = draft.giftcard;
  if (draft.discountable !== product.discountable) body.discountable = draft.discountable;
  for (const key of CLEARABLE) if (text(draft[key]) !== (product[key] ?? '')) body[key] = text(draft[key]);
  if (draft.collectionId !== (product.collectionId ?? '')) body.collectionId = draft.collectionId;
  for (const key of DIMENSIONS) {
    if (text(draft[key]) && Number(draft[key]) !== product[key]) body[key] = Number(draft[key]);
  }
  if (!sameSet(draft.categoryIds, product.categories.map((c) => c.id))) body.categoryIds = [...draft.categoryIds];
  if (!sameSet(draft.salesChannelIds, product.salesChannelIds)) body.salesChannelIds = [...draft.salesChannelIds];
  const images = [...product.images].sort((a, b) => a.rank - b.rank).map((i) => i.url);
  if (!sameList(draft.images, images)) body.images = [...draft.images];
  const before = productOptions(product);
  const after = draftOptions(draft);
  const optionsChanged = before.length !== after.length || before.some((o, i) => o.title !== after[i].title || !sameList(o.values, after[i].values));
  if (optionsChanged) body.options = after;
  return Object.keys(body).length ? body : null;
}

const tooLong = (value, max) => text(value).length > max;

/**
 * Checks that mirror the backend's rules. `product` is the saved product when editing.
 * @returns {Record<string, string>} field -> message
 */
export function validateProduct(draft, product = null) {
  const errors = {};
  if (!text(draft.title)) errors.title = 'Enter a title.';
  else if (tooLong(draft.title, LIMITS.text)) errors.title = `Use at most ${LIMITS.text} characters.`;

  const handle = text(draft.handle);
  if (handle && !HANDLE_PATTERN.test(handle)) errors.handle = 'Use lowercase letters and digits, with single hyphens between words.';
  else if (!handle && product) errors.handle = 'Enter a handle.';

  for (const key of ['subtitle', 'originCountry', 'hsCode', 'midCode', 'material']) {
    if (tooLong(draft[key], LIMITS.text)) errors[key] = `Use at most ${LIMITS.text} characters.`;
  }
  if (tooLong(draft.description, LIMITS.description)) errors.description = `Use at most ${LIMITS.description} characters.`;

  for (const key of DIMENSIONS) {
    const value = text(draft[key]);
    if (!value) {
      if (product && product[key] !== null && product[key] !== undefined) errors[key] = 'A saved value cannot be removed. Enter 0 instead.';
    } else if (!Number.isFinite(Number(value)) || Number(value) < 0) errors[key] = 'Enter a number of 0 or more.';
  }

  if (draft.images.length > LIMITS.images) errors.images = `Add at most ${LIMITS.images} images.`;
  else if (draft.images.some((url) => !IMAGE_URL_PATTERN.test(url) || url.length > LIMITS.url)) errors.images = 'Each image must be an https:// address.';
  else if (new Set(draft.images).size !== draft.images.length) errors.images = 'Each image can be added once.';
  if (text(draft.thumbnail) && !draft.images.includes(text(draft.thumbnail))) errors.thumbnail = 'Choose one of the product images, or none.';

  if (draft.categoryIds.length > LIMITS.links) errors.categoryIds = `Choose at most ${LIMITS.links} categories.`;
  if (draft.salesChannelIds.length > LIMITS.links) errors.salesChannelIds = `Choose at most ${LIMITS.links} sales channels.`;

  const options = draftOptions(draft);
  const titles = options.map((o) => o.title.toLowerCase());
  if (options.length > LIMITS.options) errors.options = `Add at most ${LIMITS.options} options.`;
  else if (options.some((o) => !o.title)) errors.options = 'Give every option a name.';
  else if (options.some((o) => o.title.length > LIMITS.text)) errors.options = `Option names have at most ${LIMITS.text} characters.`;
  else if (new Set(titles).size !== titles.length) errors.options = 'Option names must differ (ignoring case).';
  else if (options.some((o) => o.values.length === 0 || o.values.length > LIMITS.optionValues)) errors.options = `Every option needs 1 to ${LIMITS.optionValues} values.`;
  else if (options.some((o) => new Set(o.values).size !== o.values.length)) errors.options = 'Values within an option must differ.';
  else if (options.some((o) => o.values.some((v) => v.length > LIMITS.text))) errors.options = `Values have at most ${LIMITS.text} characters.`;
  return errors;
}

/** Backend field paths ("images[2]", "options[0].values[1]") -> the form field that shows them. */
export function productFieldFor(path) {
  return path.split(/[[.]/)[0];
}
