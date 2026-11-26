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

const BY_KIND = {
  [ErrorKind.FORBIDDEN]: 'You do not have permission for this in the current store.',
  [ErrorKind.NOT_FOUND]: 'It no longer exists: someone may have deleted it. The page was refreshed.',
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
