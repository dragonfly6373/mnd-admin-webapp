// Client-side checks that mirror the backend's (TASK-022): StallApprovalRequest, StallReviewReasonRequest and
// StallProfileUpdateRequest at mnd-store-api 9ec88be. The backend still decides; these only save a round trip.

export const REASON_MAX = 500;
const DOCUMENT_LAST4 = /^[A-Za-z0-9]{4}$/;
const WHOLE_VND = /^\d{1,12}$/; // @PositiveOrZero @Digits(integer = 12, fraction = 0)
export const SELF_DELIVERY_FEE_MAX = 1000000; // ASSUMPTION (store ADR-093 D4): the backend's upper bound, needs user confirmation
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "16:30:00" (backend LocalTime) -> "16:30" (an <input type="time"> value). */
export const toTimeInput = (value) => (typeof value === 'string' ? value.slice(0, 5) : '');

/** Whether a stall offers delivery, pickup or both, in words. */
export function fulfillmentLabel(stall) {
  const modes = [stall.offersSelfDelivery && 'Self delivery', stall.offersPickup && 'Pickup'].filter(Boolean);
  return modes.length ? modes.join(', ') : 'None';
}

/** "Block A2 · Unit 04.12", or null when neither is set. */
export function locationLabel(stall) {
  const parts = [stall.buildingBlock, stall.unitLabel].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}

export const hoursLabel = (stall) => `${toTimeInput(stall.defaultOpening)}–${toTimeInput(stall.defaultClosing)}`;

/** @returns {{ body?: object, errors?: Record<string, string> }} */
export function checkApproval({ documentLast4, stockLocationId, dailyFeeOverride }) {
  const errors = {};
  const last4 = documentLast4.trim();
  const location = stockLocationId.trim();
  const fee = dailyFeeOverride.trim();
  if (!DOCUMENT_LAST4.test(last4)) errors.documentLast4 = 'Enter exactly four letters or digits.';
  if (!location) errors.stockLocationId = 'Enter the stall’s stock location ID.';
  else if (location.length > 255) errors.stockLocationId = 'Use at most 255 characters.';
  if (fee && !WHOLE_VND.test(fee)) errors.dailyFeeOverride = 'Enter a whole amount in VND (digits only, up to 12).';
  if (Object.keys(errors).length) return { errors };
  return { body: { documentLast4: last4, stockLocationId: location, ...(fee && { dailyFeeOverride: fee }) } };
}

/** @returns {{ reason?: string, error?: string }} */
export function checkReason(value) {
  const reason = value.trim();
  if (!reason) return { error: 'Enter a reason. The applicant sees it.' };
  if (reason.length > REASON_MAX) return { error: `Use at most ${REASON_MAX} characters.` };
  return { reason };
}

/** The editable profile fields as form values. */
export function toProfileDraft(stall) {
  return {
    displayName: stall.displayName ?? '',
    buildingBlock: stall.buildingBlock ?? '',
    unitLabel: stall.unitLabel ?? '',
    offersSelfDelivery: Boolean(stall.offersSelfDelivery),
    offersPickup: Boolean(stall.offersPickup),
    defaultOpening: toTimeInput(stall.defaultOpening),
    defaultClosing: toTimeInput(stall.defaultClosing),
    selfDeliveryFee: String(stall.selfDeliveryFee ?? 0),
  };
}

/** Problems in a profile draft, by field (`fulfillment` for the pair of modes). */
export function validateProfile(draft) {
  const errors = {};
  if (!draft.displayName.trim()) errors.displayName = 'Enter the stall name.';
  else if (draft.displayName.trim().length > 255) errors.displayName = 'Use at most 255 characters.';
  if (draft.buildingBlock.trim().length > 50) errors.buildingBlock = 'Use at most 50 characters.';
  if (draft.unitLabel.trim().length > 50) errors.unitLabel = 'Use at most 50 characters.';
  if (!draft.offersSelfDelivery && !draft.offersPickup) errors.fulfillment = 'Offer self delivery, pickup, or both.';
  if (draft.offersSelfDelivery) {
    const fee = draft.selfDeliveryFee.trim();
    if (!/^\d{1,7}$/.test(fee) || Number(fee) > SELF_DELIVERY_FEE_MAX) errors.selfDeliveryFee = 'Enter a whole amount in VND from 0 to 1,000,000. 0 means free delivery.';
  }
  if (!TIME.test(draft.defaultOpening)) errors.defaultOpening = 'Enter an opening time.';
  if (!TIME.test(draft.defaultClosing)) errors.defaultClosing = 'Enter a closing time.';
  else if (!errors.defaultOpening && draft.defaultClosing <= draft.defaultOpening) errors.defaultClosing = 'Closing must be after opening.';
  return errors;
}

/**
 * The PATCH body: only fields that differ from the saved stall, trimmed; an emptied block or unit is sent as ""
 * (which clears it). Null when nothing changed.
 */
export function diffProfile(stall, draft) {
  const saved = toProfileDraft(stall);
  const next = {
    ...draft,
    displayName: draft.displayName.trim(),
    buildingBlock: draft.buildingBlock.trim(),
    unitLabel: draft.unitLabel.trim(),
    selfDeliveryFee: draft.selfDeliveryFee.trim(),
  };
  const body = {};
  for (const key of Object.keys(saved)) {
    if (key === 'selfDeliveryFee') continue;
    if (next[key] !== saved[key]) body[key] = next[key];
  }
  // The fee is sent only while the stall offers self delivery; a number, and only when it differs (7 digits at most).
  if (next.offersSelfDelivery && next.selfDeliveryFee !== saved.selfDeliveryFee) {
    body.selfDeliveryFee = /^\d+$/.test(next.selfDeliveryFee) ? Number(next.selfDeliveryFee) : next.selfDeliveryFee;
  }
  return Object.keys(body).length ? body : null;
}
