// Labels and rules for staff order returns (TASK-038; backend note 2026-12-04-order-returns-routes, decision 26d).

export const ReturnStatus = Object.freeze({ REQUESTED: 'requested', PARTIALLY_RECEIVED: 'partially_received', RECEIVED: 'received', CANCELED: 'canceled' });

export const RETURN_STATUS = {
  [ReturnStatus.REQUESTED]: { tone: 'info', label: 'Requested' },
  [ReturnStatus.PARTIALLY_RECEIVED]: { tone: 'warning', label: 'Partly received' },
  [ReturnStatus.RECEIVED]: { tone: 'success', label: 'Received' },
  [ReturnStatus.CANCELED]: { tone: 'neutral', label: 'Canceled' },
};

export const INSPECT_CONSEQUENCE =
  'The refund goes to the original payment method, for the received units that are not damaged. Stock is restocked only for those undamaged units. Totals can only go up, so this cannot be undone.';

export const CANCEL_CONSEQUENCE = 'The buyer’s return request is closed and nothing is refunded or restocked. This is possible only while no unit has been inspected.';

const num = (value) => Number(value ?? 0) || 0;

/** A return can be canceled only while nothing was inspected (and it is not canceled already). */
export function mayCancelReturn(ret) {
  return ret?.status === ReturnStatus.REQUESTED && (ret.items ?? []).every((i) => num(i.receivedQuantity) === 0);
}

/** An inspection can be recorded while the return is open and some line still has units left to receive. */
export function mayInspectReturn(ret) {
  return Boolean(ret) && ret.status !== ReturnStatus.CANCELED && (ret.items ?? []).some((i) => num(i.receivedQuantity) < num(i.quantity));
}

/** Form state from the stored values (the minimum of each field), as strings. */
export function initialInspection(items) {
  return Object.fromEntries((items ?? []).map((i) => [i.id, { received: String(num(i.receivedQuantity)), damaged: String(num(i.damagedQuantity)) }]));
}

const whole = (text) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : null);

/**
 * Checks the form against the stored totals: whole units, received between the stored value and the requested
 * quantity, damaged between its stored value and received. Resolves { lines, errors } (errors by return item ID).
 */
export function checkInspection(items, values) {
  const errors = {};
  const lines = [];
  for (const item of items) {
    const v = values[item.id] ?? { received: '0', damaged: '0' };
    const received = whole(v.received);
    const damaged = whole(v.damaged);
    const msg = {};
    if (received === null) msg.received = 'Enter a whole number of units.';
    else if (received < num(item.receivedQuantity)) msg.received = `At least ${num(item.receivedQuantity)}: already recorded.`;
    else if (received > num(item.quantity)) msg.received = `At most ${num(item.quantity)}: the quantity requested.`;
    if (damaged === null) msg.damaged = 'Enter a whole number of units.';
    else if (damaged < num(item.damagedQuantity)) msg.damaged = `At least ${num(item.damagedQuantity)}: already recorded.`;
    else if (received !== null && damaged > received) msg.damaged = 'Cannot exceed the units received.';
    if (msg.received || msg.damaged) errors[item.id] = msg;
    else lines.push({ returnItemId: item.id, receivedQuantity: received, damagedQuantity: damaged });
  }
  return { lines, errors };
}

/** Units that this inspection would newly accept (received, not damaged), over the stored totals. */
export function newlyAccepted(items, lines) {
  return lines.reduce((sum, line) => {
    const item = items.find((i) => i.id === line.returnItemId);
    const before = Math.max(0, num(item?.receivedQuantity) - num(item?.damagedQuantity));
    return sum + Math.max(0, line.receivedQuantity - line.damagedQuantity - before);
  }, 0);
}

/** Our wording for a 404 or 409 on a return write; a 409 carries the backend's reason. */
export function describeReturnStale(error) {
  if (error?.kind === 'not-found') return 'This return is no longer in this store. The list has been refreshed.';
  return `${error?.message || 'The return changed in the meantime.'} The return has been refreshed.`;
}
