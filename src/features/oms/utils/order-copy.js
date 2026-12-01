// Labels, permission codes and filter helpers for staff order reads (TASK-011, backend E08-T06-A).

/** Backend permission codes (E08-T06-A, V048). */
export const Codes = Object.freeze({
  ORDER_READ: 'order.read',
  /** Backend E08-T15 (V067): cancel-uncollected. */
  ORDER_MANAGE: 'order.manage',
  CUSTOMER_CONTACT_READ: 'customer.contact.read',
  CUSTOMER_READ: 'customer.read',
  CATALOG_READ: 'catalog.read',
  PLATFORM_CATALOG_READ: 'platform.catalog.read',
});

/** `order.status` without `draft`: draft orders are never listed (OD4). */
export const ORDER_STATUS = {
  pending: { tone: 'info', label: 'Pending' },
  requires_action: { tone: 'warning', label: 'Requires action' },
  completed: { tone: 'success', label: 'Completed' },
  canceled: { tone: 'danger', label: 'Canceled' },
  archived: { tone: 'neutral', label: 'Archived' },
};

/** Derived by OMS from the order lines' quantities (OD2). */
export const FULFILLMENT_STATUS = {
  not_fulfilled: { tone: 'neutral', label: 'Not fulfilled' },
  partially_fulfilled: { tone: 'warning', label: 'Partly fulfilled' },
  fulfilled: { tone: 'info', label: 'Fulfilled' },
  partially_shipped: { tone: 'warning', label: 'Partly shipped' },
  shipped: { tone: 'info', label: 'Shipped' },
  delivered: { tone: 'success', label: 'Delivered' },
};

/**
 * What OMS reconciliation has recorded (`paymentStatusSource: 'oms_reconciled'`), not payment's live state, and
 * `unreconciled` until it has recorded anything (OD2, I1). Not filterable.
 */
export const PAYMENT_STATUS = {
  unreconciled: { tone: 'neutral', label: 'Not reconciled yet' },
  not_paid: { tone: 'warning', label: 'Not paid' },
  partially_paid: { tone: 'warning', label: 'Partly paid' },
  paid: { tone: 'success', label: 'Paid' },
  partially_refunded: { tone: 'info', label: 'Partly refunded' },
  refunded: { tone: 'neutral', label: 'Refunded' },
};

export const CHANGE_STATUS = {
  requested: { tone: 'info', label: 'Requested' },
  pending: { tone: 'warning', label: 'Pending' },
  confirmed: { tone: 'success', label: 'Confirmed' },
  declined: { tone: 'danger', label: 'Declined' },
  canceled: { tone: 'neutral', label: 'Canceled' },
};

export const optionsOf = (map) => Object.entries(map).map(([value, { label }]) => ({ value, label }));

/** "#1042", the store's own number, or the ID when the order has neither. */
export function orderLabel(order) {
  if (!order) return '';
  if (order.customDisplayId) return order.customDisplayId;
  if (order.displayId !== null && order.displayId !== undefined) return `#${order.displayId}`;
  return order.id;
}

/** `q` is an exact match on the backend; trim it and keep it within the backend's 320 characters. */
export const normalizeSearch = (text) => text.trim().slice(0, 320);

/** ISO 4217 code for formatting. Order rows are snapshots that backend ADR-065 D5 leaves as stored, so they may be lower case. */
export const currencyOf = (order) => order?.currencyCode?.toUpperCase();

/** Statuses the backend cancels as uncollected (E08-T15); any other is a 409. */
const CANCELABLE = new Set(['pending', 'requires_action']);

/**
 * Whether to offer "Cancel uncollected order": a pending order with no live fulfillment that has shipped, been
 * delivered or been handed over. The payment provider and collection state are not in the staff detail, so the
 * backend decides those (409).
 */
export function mayCancelUncollected(order) {
  if (!order || !CANCELABLE.has(order.status)) return false;
  return !(order.fulfillments ?? []).some((f) => !f.canceledAt && (f.shippedAt || f.deliveredAt));
}

export const CANCEL_REASON_MAX = 500;

/** The optional reason, trimmed (`null` when empty), or an error. */
export function checkCancelReason(input) {
  const reason = (input ?? '').trim();
  if (reason.length > CANCEL_REASON_MAX) return { error: `Use at most ${CANCEL_REASON_MAX} characters.` };
  return { reason: reason || null };
}
