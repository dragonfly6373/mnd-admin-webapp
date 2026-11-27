// Labels, permission codes and failure wording for catalog and inventory (TASK-007).
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';
import { describeError } from '@common/components/feedback/ErrorState.jsx';

/** Backend permission codes (E04-T08 OD2, E04-T09 OD3). `.manage` does not imply `.read`. */
export const Codes = Object.freeze({
  CATALOG_READ: 'catalog.read',
  CATALOG_MANAGE: 'catalog.manage',
  PLATFORM_CATALOG_READ: 'platform.catalog.read',
  PLATFORM_CATALOG_MANAGE: 'platform.catalog.manage',
  INVENTORY_READ: 'inventory.read',
  INVENTORY_MANAGE: 'inventory.manage',
  PLATFORM_INVENTORY_READ: 'platform.inventory.read',
  PLATFORM_INVENTORY_MANAGE: 'platform.inventory.manage',
  // Variant prices (TASK-008, backend E02-T22 V061): owner-only by default; no matching `.read` code.
  PRICING_MANAGE: 'pricing.manage',
  PLATFORM_PRICING_MANAGE: 'platform.pricing.manage',
});

export const PRODUCT_STATUS = {
  draft: { tone: 'neutral', label: 'Draft' },
  proposed: { tone: 'info', label: 'Proposed' },
  published: { tone: 'success', label: 'Published' },
  rejected: { tone: 'danger', label: 'Rejected' },
};
export const PRODUCT_STATUS_OPTIONS = Object.entries(PRODUCT_STATUS).map(([value, { label }]) => ({ value, label }));

export const RESERVATION_STATUS = {
  ACTIVE: { tone: 'info', label: 'Active' },
  RELEASED: { tone: 'neutral', label: 'Released' },
  CONSUMED: { tone: 'success', label: 'Consumed' },
  EXPIRED: { tone: 'warning', label: 'Expired' },
};

export const ADJUSTMENT_REASON_LABELS = {
  received: 'Received',
  count_correction: 'Count correction',
  damaged: 'Damaged',
  lost: 'Lost',
  returned: 'Returned',
  other: 'Other',
};

/**
 * A 403 or 404 on a catalog or inventory write is about reach, not the form (backend E04-T12, ADR-047 D4): another
 * store's owned product answers 404 as if it did not exist, and a market stall's write of shared data answers 403
 * even with the store code. The store kind (TASK-026) lets the screens predict most stall refusals, but not an
 * inventory item's (items carry no owner), and the server still decides, so the 403 still names both causes. The
 * prices drawer (TASK-008) words the same rules for prices.
 */
export const REACH_RULES = Object.freeze({
  stall: 'A market stall can change only its own products and their stock, not shared catalog or inventory data.',
  owner: 'Only the store that owns a product can change it, its variants and their stock.',
});
export const WRITE_REACH = Object.freeze({
  [ErrorKind.FORBIDDEN]: {
    title: 'This store cannot make this change.',
    body: `Changes need the management permission in the current store. ${REACH_RULES.stall}`,
  },
  [ErrorKind.NOT_FOUND]: {
    title: 'This was not found.',
    body: `It may have been deleted, or it belongs to a product owned by another store. ${REACH_RULES.owner} The page was refreshed.`,
  },
});
/** Creating a product: a stall may create only products it owns (shared is its 403). */
export const CREATE_PRODUCT_REACH = Object.freeze({
  ...WRITE_REACH,
  [ErrorKind.FORBIDDEN]: {
    title: 'This store cannot create this product.',
    body: 'Creating products needs the catalog management permission in the current store. A market stall can create only products it owns: choose "Owned by this store" and try again.',
  },
});

/** Where a store creates an item it owns (TASK-024, backend E04-T12 Q1). */
const LINKED_ITEM_PATH = 'open the product, choose "Inventory items" on a variant, then "New item for this variant"';
/** Creating an unlinked (shared) inventory item: a stall's 403. */
export const CREATE_ITEM_REACH = Object.freeze({
  ...WRITE_REACH,
  [ErrorKind.FORBIDDEN]: {
    title: 'This store cannot create a shared item.',
    body: `Creating items needs the inventory management permission in the current store. A market stall can create only items for products it owns: ${LINKED_ITEM_PATH}.`,
  },
});
/** Creating an item linked to a variant: 403 for a stall with a shared product, 404 for a deleted or foreign product. */
export const LINKED_ITEM_REACH = Object.freeze({
  [ErrorKind.FORBIDDEN]: {
    title: 'This store cannot create an item for this product.',
    body: 'Creating items needs the inventory management permission in the current store. A market stall can add items only to products it owns, not to shared products.',
  },
  [ErrorKind.NOT_FOUND]: {
    title: 'This product or variant was not found.',
    body: `It may have been deleted, or the product belongs to another store. ${REACH_RULES.owner} The page was refreshed.`,
  },
});

/**
 * Which existing items a variant can link (backend `inventoryItemOwnerMismatch`), by `Ownership`: an item belongs to
 * the owner of the products it is linked to, and a new link must keep it with the product's owner.
 */
export const LINK_RULE = Object.freeze({
  shared: 'This product is shared, so it can link only shared items (items not linked to any store\'s own product). A new item made here is shared too.',
  'this-store': 'This product is owned by this store, so it can link only this store\'s items. A new item made here belongs to this store.',
  'other-store': 'This product belongs to another store, so it can link only that store\'s items. A new item made here belongs to that store.',
});

/**
 * Why a control is read-only in a market stall without the platform code (TASK-026, backend E03-T15): the stall's
 * store codes do not reach shared data. A platform code still does, so these show only without it.
 */
export const STALL_READ_ONLY = Object.freeze({
  product: 'This product is shared by every store. A market stall cannot change shared products, their variants, prices or inventory items. The platform team can.',
  categories: 'Categories are shared by every store, so a market stall cannot change them. The platform team manages them.',
  collections: 'Collections are shared by every store, so a market stall cannot change them. The platform team manages them.',
  items: `Items not linked to a product are shared, so a market stall cannot create them here. To stock this store's own products, ${LINKED_ITEM_PATH}.`,
  ownership: 'A market stall can create only products it owns, so the product will be owned by this store. This cannot be changed later.',
  links: 'This store is a market stall: it can link only items made for its own products. The list below cannot tell them apart, so a shared item is refused when you save. "New item for this variant" makes one that belongs here.',
});

/** The reach copy for an error, or null when the error is about something else. */
export const reachOf = (error, reach = WRITE_REACH) => (isApiRequestError(error) ? (reach[error.kind] ?? null) : null);

const BY_KIND = {
  [ErrorKind.FORBIDDEN]: WRITE_REACH[ErrorKind.FORBIDDEN].body,
  [ErrorKind.NOT_FOUND]: WRITE_REACH[ErrorKind.NOT_FOUND].body,
};

/** One sentence for a failed action, for a toast. Conflicts and domain rules carry the backend's own message. */
export function describeFailure(error) {
  if (!isApiRequestError(error)) return describeError(error).body;
  if (BY_KIND[error.kind]) return BY_KIND[error.kind];
  if (error.kind === ErrorKind.VALIDATION) {
    return error.formErrors[0] ?? Object.values(error.fieldErrors)[0]?.[0] ?? 'Check the details and try again.';
  }
  return describeError(error).body;
}

/** Error kinds a form shows inline (summary and fields); anything else is an `ErrorState`. */
export const FORM_ERROR_KINDS = new Set([ErrorKind.VALIDATION, ErrorKind.UNPROCESSABLE, ErrorKind.CONFLICT]);

/** Backend field errors re-keyed by form field (`mapPath('images[2]')` -> 'images'). */
export function mapFieldErrors(error, mapPath = (path) => path.split(/[[.]/)[0]) {
  const result = {};
  for (const [path, messages] of Object.entries(error?.fieldErrors ?? {})) (result[mapPath(path)] ??= []).push(...messages);
  return result;
}

/** A client-side `{ field: message }` map in the error summary's shape, or null when there are none. */
export function toSummary(errors) {
  const entries = Object.entries(errors);
  return entries.length ? { formErrors: [], fieldErrors: Object.fromEntries(entries.map(([k, v]) => [k, [v]])) } : null;
}
