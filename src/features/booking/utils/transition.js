// Booking transitions a person can take from each status (backend E17-T06, `BookingInstanceService`). The backend also
// checks time windows (check-in opens before the start, no-show only after it) and answers 409 outside them, so the
// list offers every move the status allows and shows the refusal.

export const ACTIONS = {
  'check-in': { label: 'Check in', icon: 'login', title: 'Check this booking in?', body: 'Marks the guest as arrived. Check-in opens shortly before the slot starts and closes when it ends.', confirm: 'Check in' },
  complete: { label: 'Complete', icon: 'check-all', title: 'Mark this booking completed?', body: 'Marks the service as delivered. Possible from the slot start.', confirm: 'Mark completed' },
  'no-show': { label: 'No-show', icon: 'account-cancel-outline', title: 'Mark this booking as a no-show?', body: 'The guest did not arrive. Possible only after the slot starts. The capacity is not returned.', confirm: 'Mark no-show' },
  cancel: { label: 'Cancel booking', icon: 'close-circle-outline', title: 'Cancel this booking?', body: 'The slot capacity is returned. A cancellation does not refund the buyer: refund the payment separately from the order.', confirm: 'Cancel booking' },
};

const BY_STATUS = {
  CONFIRMED: ['check-in', 'complete', 'no-show', 'cancel'],
  CHECKED_IN: ['complete'],
};

/** The action ids offered for a status; none for a finished booking. */
export const actionsFor = (status) => BY_STATUS[status] ?? [];

/** The reason code the backend accepts for a cancel: 1-64 letters, digits, `_`, `.`, `-` (no free text). */
export const REASON_CODE = /^[A-Za-z0-9_.-]{1,64}$/;

/** A new `Idempotency-Key` for one opening of a transition dialog. */
export const newIdempotencyKey = () => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `k-${Date.now()}-${Math.random().toString(36).slice(2)}`);
