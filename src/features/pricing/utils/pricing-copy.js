// Labels, permission codes and failure wording for the pricing screens (TASK-008 slice 2, backend E05-T11).
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';

/** Backend permission codes (E02-T22 V061, E05-T11 V071): owner-only by default; reads need the write code too. */
export const Codes = Object.freeze({
  PRICING_MANAGE: 'pricing.manage',
  PLATFORM_PRICING_MANAGE: 'platform.pricing.manage',
  PROMOTION_MANAGE: 'promotion.manage',
  PLATFORM_PROMOTION_MANAGE: 'platform.promotion.manage',
});

export const PRICE_LIST_STATUS = {
  active: { tone: 'success', label: 'Active' },
  draft: { tone: 'neutral', label: 'Draft' },
};
export const PRICE_LIST_TYPE = {
  sale: { label: 'Sale' },
  override: { label: 'Override' },
};
export const PRICE_LIST_STATUS_OPTIONS = Object.entries(PRICE_LIST_STATUS).map(([value, { label }]) => ({ value, label }));
export const PRICE_LIST_TYPE_OPTIONS = Object.entries(PRICE_LIST_TYPE).map(([value, { label }]) => ({ value, label }));

/** What each access failure means for these shared resources (backend E05-T11 Q2, ADR-047 D4 stall guard). */
export const STALL_RULE = 'A market stall cannot manage shared pricing with its store permissions; the platform permission is needed.';
export const REACH = Object.freeze({
  [ErrorKind.FORBIDDEN]: {
    title: 'This store cannot manage this.',
    body: `Pricing needs the pricing (or promotion) permission in the current store, or the platform one. ${STALL_RULE}`,
  },
  [ErrorKind.NOT_FOUND]: {
    title: 'This was not found.',
    body: 'It may have been removed, or the store is no longer active. The page was refreshed.',
  },
});
export const reachOf = (error, reach = REACH) => (isApiRequestError(error) ? (reach[error.kind] ?? null) : null);


export const PROMOTION_STATUS = {
  active: { tone: 'success', label: 'Active' },
  draft: { tone: 'neutral', label: 'Draft' },
  inactive: { tone: 'warning', label: 'Inactive' },
};

/** One sentence for a failed survey-reward assignment write (backend E05-T08): a 400 or 404 carries the reason in its message. */
export function describeRewardFailure(error) {
  if (isApiRequestError(error)) {
    if (error.kind === ErrorKind.VALIDATION || error.kind === ErrorKind.NOT_FOUND) {
      const detail = error.formErrors[0] ?? Object.values(error.fieldErrors)[0]?.[0] ?? error.message;
      if (detail) return detail;
    }
    if (error.kind === ErrorKind.FORBIDDEN) return 'Assigning survey rewards needs the platform promotion permission (platform permissions need multi-factor sign-in).';
  }
  return 'The change could not be made. Check the list and try again.';
}
