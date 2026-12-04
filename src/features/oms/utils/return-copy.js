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

/** Staff wording per stable backend refusal reason (store-api run 34; `errors[0].reason`, branch on it, never on the message). */
export const RETURN_REASON_COPY = {
  returnNotDelivered: 'The order has not been fulfilled yet, so it cannot be returned.',
  returnWindowClosed: 'The 7-day return window for this order has closed.',
  returnQuantityExceeded: 'More units were requested than were delivered and not yet returned.',
  returnAlreadyInspected: 'Units of this return were already inspected, so it can no longer be canceled (or, if it is complete, inspected again).',
  returnCanceled: 'This return was canceled, so it cannot be inspected.',
  returnNotActionable: 'The return is in a state that does not allow this action.',
  returnNotRefundableAutomatically:
    'The refund cannot be made automatically (the order was paid with several payments, or its credit has no customer). Nothing was recorded; refund it outside this screen.',
  returnRefundBalanceTooLow: 'The payment has less refundable balance than this refund needs. Nothing was recorded.',
  returnNoLines: 'Enter at least one line.',
  returnLineInvalid: 'A line is repeated or does not belong to this order.',
  returnQuantityInvalid: 'Quantities must be whole numbers, zero or more.',
  returnQuantityOutOfBounds:
    'These totals are outside the allowed bounds: not below what is recorded, received not above requested, damaged not above received.',
};

/** The stable refusal code of a failed return call, or null (404, 401, 403 and network failures carry none). */
export function returnReasonOf(error) {
  const reason = (error?.errors ?? []).find((e) => typeof e?.reason === 'string')?.reason;
  return reason ?? null;
}

/** Wording for a 400 or 409 on a return write; an unknown reason falls back to the backend's message. */
export function describeReturnRefusal(error) {
  const reason = returnReasonOf(error);
  if (reason && RETURN_REASON_COPY[reason]) return RETURN_REASON_COPY[reason];
  return error?.message || 'The return could not be changed.';
}

/** Our wording for a 404 or 409 on a return write; a 409 says why by its reason code. */
export function describeReturnStale(error) {
  if (error?.kind === 'not-found') return 'This return is no longer in this store. The list has been refreshed.';
  const text = returnReasonOf(error) ? describeReturnRefusal(error) : error?.message || 'The return changed in the meantime.';
  return `${text} The return has been refreshed.`;
}

// Staff-recorded return shipments (TASK-041, store E08-T06-C).
export const SHIPMENT_METHODS = [
  { value: 'BUYER_DROP_OFF', label: 'Buyer drops it off' },
  { value: 'SELF_SHIP', label: 'Buyer ships it themselves' },
];
export const SHIPMENT_METHOD_LABEL = Object.fromEntries(SHIPMENT_METHODS.map((m) => [m.value, m.label]));
export const SHIPMENT_LIMITS = { carrierName: 100, trackingCode: 100, note: 500 };

RETURN_REASON_COPY.returnNotShippable = 'This return is already canceled or fully received, so no shipment can be recorded for it.';

/** A shipment can be recorded while the return is open (not canceled, not fully received). */
export function mayRecordShipment(ret) {
  return Boolean(ret) && ret.status !== ReturnStatus.CANCELED && ret.status !== ReturnStatus.RECEIVED;
}

const trimmed = (value) => String(value ?? '').trim();

/**
 * Checks the shipment form (`method`, `carrierName`, `trackingCode`, `shippedAt` as a `datetime-local` value, `note`) and
 * builds the body: blank optional fields are left out, `shippedAt` goes as an instant. Resolves { body, errors }.
 */
export function checkShipment(values) {
  const errors = {};
  if (!SHIPMENT_METHOD_LABEL[values.method]) errors.method = 'Choose how the goods are sent back.';
  for (const [field, max] of Object.entries(SHIPMENT_LIMITS)) {
    if (trimmed(values[field]).length > max) errors[field] = `At most ${max} characters.`;
  }
  let shippedAt = null;
  if (trimmed(values.shippedAt)) {
    const date = new Date(values.shippedAt);
    if (Number.isNaN(date.getTime())) errors.shippedAt = 'Enter a valid date and time.';
    else shippedAt = date.toISOString();
  }
  if (Object.keys(errors).length) return { body: null, errors };
  const body = { method: values.method };
  for (const field of ['carrierName', 'trackingCode', 'note']) if (trimmed(values[field])) body[field] = trimmed(values[field]);
  if (shippedAt) body.shippedAt = shippedAt;
  return { body, errors };
}

/** Whether recording `body` again after an unknown outcome is harmless: only a tracking code makes a replay a no-op. */
export const isReplaySafeShipment = (body) => Boolean(body?.trackingCode);
