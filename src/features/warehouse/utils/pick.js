// Pick progress rules (TASK-057, backend E12-T03-A, ADR-102 D4). Quantities are BigDecimal (at most 20 integer and 18
// fraction digits): they are checked and compared as exact decimals and sent as strings, never through floating point.
import { errorReason } from '@common/api/api-error.js';

const DECIMAL = /^\d{1,20}(\.\d{1,18})?$/;
const SCALE = 18;

/** "1.50" -> "1.5", "," as the decimal mark accepted; null when it is not a non-negative decimal. */
export function normalizeQuantity(input) {
  const value = String(input ?? '').trim().replace(',', '.');
  if (!DECIMAL.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  const trimmedFraction = fraction.replace(/0+$/, '');
  const integer = whole.replace(/^0+(?=\d)/, '');
  return trimmedFraction ? `${integer}.${trimmedFraction}` : integer;
}

const scaled = (normalized) => {
  const [whole, fraction = ''] = normalized.split('.');
  return BigInt(whole) * 10n ** BigInt(SCALE) + BigInt(fraction.padEnd(SCALE, '0'));
};

/** -1, 0 or 1 comparing two decimals (strings or numbers from the API). */
export function compareQuantity(a, b) {
  const x = scaled(normalizeQuantity(a));
  const y = scaled(normalizeQuantity(b));
  return x < y ? -1 : x > y ? 1 : 0;
}

/** `{ quantity }` to send, or `{ error }`. `planned` is the item's planned quantity. */
export function checkPicked(input, planned) {
  const quantity = normalizeQuantity(input);
  if (quantity === null) return { error: 'Enter a number of 0 or more, such as 2 or 1.5.' };
  if (compareQuantity(quantity, planned) > 0) return { error: `Pick at most ${normalizeQuantity(planned)} (the planned quantity).` };
  return { quantity };
}

/** The `PUT …/pick` body: the absolute picked quantity, and the value on screen as `expectedPickedQuantity`. */
export function pickBody(picked, expectedOnScreen) {
  return { pickedQuantity: picked, expectedPickedQuantity: normalizeQuantity(expectedOnScreen) };
}

/** Joins a view's `picks` with the fulfillment items (`pick.itemId` is the item `id`): one row per item. */
export function pickRows(view) {
  const items = new Map((view?.fulfillment?.items ?? []).map((item) => [item.id, item]));
  return (view?.picks ?? []).map((pick) => ({ ...pick, item: items.get(pick.itemId) ?? null, id: pick.itemId }));
}

/** `{ picked, planned, items, done }`: totals for a progress line (display only; the server decides `pickComplete`). */
export function pickProgress(view) {
  const picks = view?.picks ?? [];
  const done = picks.filter((p) => compareQuantity(p.pickedQuantity, p.quantity) >= 0).length;
  return { items: picks.length, done, complete: Boolean(view?.pickComplete) };
}

/** Wording per stable refusal reason of a pick or a transition; `null` for an error the generic state handles. */
const PICK_REFUSALS = {
  stalePickedQuantity: { tone: 'warning', title: 'Not saved: another station changed this item', body: 'The newer quantity is shown now. Check it, then pick again if it is still needed.' },
  staleFulfillmentVersion: { tone: 'warning', title: 'Not saved: this fulfillment changed', body: 'Someone else changed it while you had it open. The newer state is shown now; nothing of yours was applied.' },
  fulfillmentNotPickable: { tone: 'warning', title: 'This fulfillment can no longer be picked', body: 'It was packed, canceled or put on a risk hold. The current state is shown now.' },
  pickedExceedsQuantity: { tone: 'danger', title: 'Not saved: more than planned', body: 'The picked quantity cannot be above the planned quantity.' },
};

/**
 * What to tell the person about a failed pick, and whether the screen must reload to show the newer server state
 * (`reload`). A conflict is never retried with the old numbers: the server's state wins and the person decides again.
 */
export function describePickFailure(error) {
  const reason = errorReason(error);
  if (reason && PICK_REFUSALS[reason]) return { ...PICK_REFUSALS[reason], reload: error.kind === 'conflict' };
  if (error?.kind === 'conflict') return { tone: 'warning', title: 'Not saved: this fulfillment changed', body: 'The newer state is shown now.', reload: true };
  if (error?.kind === 'not-found') return { tone: 'warning', title: 'This fulfillment is not available to you', body: 'It was removed, or it is at a location you cannot work at.', reload: true };
  if (error?.kind === 'forbidden') return { tone: 'danger', title: 'You cannot pick in this store', body: 'Picking needs fulfillment.warehouse.', reload: false };
  return null;
}
