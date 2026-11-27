// Labels, permission codes and status rules for staff fulfillments (TASK-011, backend E09-T06; OMS SAD §16).

/** Backend permission codes (E09-T04). */
export const FulfillmentCodes = Object.freeze({
  WAREHOUSE: 'fulfillment.warehouse',
  SELF_DELIVERY: 'fulfillment.self_delivery',
  RISK_CLEARANCE: 'fulfillment.risk_clearance',
  INVENTORY_READ: 'inventory.read',
  PLATFORM_INVENTORY_READ: 'platform.inventory.read',
});

/** Any of these admits the fulfillment reads. */
export const FULFILLMENT_READ_CODES = Object.freeze([FulfillmentCodes.WAREHOUSE, FulfillmentCodes.SELF_DELIVERY, FulfillmentCodes.RISK_CLEARANCE]);

/** The provider the store's own staff deliver with (E09-T04; ADR-047 D9). Ship and deliver then need self_delivery. */
export const SELF_DELIVERY_PROVIDER = 'SELF_DELIVERY';

/** `FulfillmentResponse.status` (FulfillmentStatusRules): a risk hold overrides every state but cancellation. */
export const FulfillmentStatus = Object.freeze({
  PLANNED: 'PLANNED',
  PACKED: 'PACKED',
  SHIPPED: 'SHIPPED',
  DELIVERED: 'DELIVERED',
  CANCELED: 'CANCELED',
  AWAITING_RISK_CLEARANCE: 'AWAITING_RISK_CLEARANCE',
});

export const FULFILLMENT_STATE = {
  [FulfillmentStatus.PLANNED]: { tone: 'info', label: 'Planned' },
  [FulfillmentStatus.PACKED]: { tone: 'info', label: 'Packed' },
  [FulfillmentStatus.SHIPPED]: { tone: 'warning', label: 'Shipped' },
  [FulfillmentStatus.DELIVERED]: { tone: 'success', label: 'Delivered' },
  [FulfillmentStatus.CANCELED]: { tone: 'neutral', label: 'Canceled' },
  [FulfillmentStatus.AWAITING_RISK_CLEARANCE]: { tone: 'danger', label: 'Held for risk review' },
};

/** E08-T17: how the buyer receives the order. `null` on an order that predates it, shown as not recorded. */
export const FULFILLMENT_MODE = {
  DELIVERY: 'Delivery',
  PICKUP: 'Pickup',
};

/**
 * What each action needs and does. `code` is the permission, or 'provider' for ship and deliver (self_delivery for
 * SELF_DELIVERY, warehouse otherwise). `consequence` is shown in the confirmation.
 */
export const FULFILLMENT_ACTIONS = {
  pack: {
    label: 'Mark packed',
    icon: 'package-variant-closed',
    code: FulfillmentCodes.WAREHOUSE,
    title: 'Mark this fulfillment as packed?',
    consequence: 'This records that its items are packed and ready to ship.',
    pending: 'Marking packed…',
    done: 'Fulfillment packed',
  },
  ship: {
    label: 'Mark shipped',
    icon: 'truck-delivery-outline',
    code: 'provider',
    title: 'Mark this fulfillment as shipped?',
    consequence: 'This uses up the stock reserved for its items. A shipped fulfillment cannot be canceled.',
    pending: 'Marking shipped…',
    done: 'Fulfillment shipped',
  },
  deliver: {
    label: 'Mark delivered',
    icon: 'check-circle-outline',
    code: 'provider',
    title: 'Mark this fulfillment as delivered?',
    consequence: 'This records that the buyer has received its items. It cannot be undone.',
    pending: 'Marking delivered…',
    done: 'Fulfillment delivered',
  },
  cancel: {
    label: 'Cancel fulfillment',
    icon: 'close',
    code: FulfillmentCodes.WAREHOUSE,
    tone: 'danger',
    title: 'Cancel this fulfillment?',
    consequence: 'Its items count as unfulfilled again and the stock set aside for it is released. A canceled fulfillment cannot be reopened.',
    pending: 'Canceling…',
    done: 'Fulfillment canceled',
  },
  clear: {
    label: 'Clear risk hold',
    icon: 'shield-check-outline',
    code: FulfillmentCodes.RISK_CLEARANCE,
    title: 'Clear the risk hold?',
    consequence: 'The carrier booking can then go ahead. Your reason is recorded in the order’s change history.',
    pending: 'Clearing…',
    done: 'Risk hold cleared',
  },
};

/** The actions the backend accepts in each status (FulfillmentExecutionService); anything else is a 409. */
export const STEPS = {
  [FulfillmentStatus.PLANNED]: ['pack', 'cancel'],
  [FulfillmentStatus.PACKED]: ['ship', 'cancel'],
  [FulfillmentStatus.SHIPPED]: ['deliver'],
  [FulfillmentStatus.AWAITING_RISK_CLEARANCE]: ['clear', 'cancel'],
  [FulfillmentStatus.DELIVERED]: [],
  [FulfillmentStatus.CANCELED]: [],
};

/** The code an action needs on this fulfillment. */
export function codeFor(action, fulfillment) {
  const { code } = FULFILLMENT_ACTIONS[action];
  if (code !== 'provider') return code;
  return fulfillment.providerId === SELF_DELIVERY_PROVIDER ? FulfillmentCodes.SELF_DELIVERY : FulfillmentCodes.WAREHOUSE;
}

/**
 * The next steps for a fulfillment: `{ allowed: [action], missing: [{ action, code }] }`. `codes` are the current
 * store's permission codes. A step the person cannot take is listed with the code it needs, never hidden silently.
 */
export function nextSteps(fulfillment, codes) {
  const allowed = [];
  const missing = [];
  for (const action of STEPS[fulfillment.status] ?? []) {
    const code = codeFor(action, fulfillment);
    if (codes.includes(code)) allowed.push(action);
    else missing.push({ action, code });
  }
  return { allowed, missing };
}

/** "Last change": the latest of the fulfillment's timestamps, or null while it is only planned. */
export function lastChange(fulfillment) {
  return [fulfillment.canceledAt, fulfillment.deliveredAt, fulfillment.shippedAt, fulfillment.packedAt].filter(Boolean).sort().at(-1) ?? null;
}

/** Risk-clearance reasons: StaffRiskClearanceRequest.reason @NotBlank @Size(max = 1000). */
export const REASON_MAX = 1000;

/** The reason to send, or an error. */
export function checkReason(input) {
  const reason = (input ?? '').trim();
  if (!reason) return { error: 'Enter the reason for clearing the hold.' };
  if (reason.length > REASON_MAX) return { error: `Use at most ${REASON_MAX} characters.` };
  return { reason };
}

/** Why the provider of a plan cannot be found from the order (no provider route exists; see the ADMIN-REQ). */
export const PROVIDER_REQUEST = 'ADMIN-REQ-2026-11-27-fulfillment-provider-reads';
