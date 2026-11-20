// Labels, permission codes and filter helpers for staff order reads (TASK-011, backend E08-T06-A).

/** Backend permission codes (E08-T06-A, V048). */
export const Codes = Object.freeze({
  ORDER_READ: 'order.read',
  CUSTOMER_CONTACT_READ: 'customer.contact.read',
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

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const startOfLocalDay = (day) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/**
 * The date filter's local days ('YYYY-MM-DD') as the backend's instants: `createdFrom` is inclusive (start of the
 * first day) and `createdTo` exclusive (start of the day after the last), so a one-day range is valid. A range out of
 * order, or a malformed day, is not sent: the field reports it instead.
 * @returns {{ createdFrom?: string, createdTo?: string }}
 */
export function createdRange(from, to) {
  const validFrom = DAY.test(from ?? '') ? from : '';
  const validTo = DAY.test(to ?? '') ? to : '';
  if (validFrom && validTo && validFrom > validTo) return {};
  const range = {};
  if (validFrom) range.createdFrom = startOfLocalDay(validFrom).toISOString();
  if (validTo) {
    const next = startOfLocalDay(validTo);
    next.setDate(next.getDate() + 1);
    range.createdTo = next.toISOString();
  }
  return range;
}

/** ISO 4217 code for formatting; order currency codes may arrive in lower case. */
export const currencyOf = (order) => order?.currencyCode?.toUpperCase();
