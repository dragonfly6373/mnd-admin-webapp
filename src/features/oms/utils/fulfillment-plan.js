// The "Plan fulfillment" form (TASK-011, backend E09-T06). Quantities are exact decimals (BigDecimal on the backend):
// checked as scaled BigInts and sent as strings, never through floating point (RULES §9).
//
// The provider comes from the order's shipping method: `providerId` on the staff order detail (backend E09-T11 D2) is
// SELF_DELIVERY for a stall order, else the method's shipping option's current provider, else null. The locations to
// offer are the ones that serve that provider (`GET …/stock-locations?providerId=`, E09-T11 D4), so a listed pair
// passes the backend's plan check. A stall pickup plans with no address (E09-T08 OP1); the backend decides that.
import { fromMinor, toMinor } from '@common/utils/money.js';

/** Fraction digits the backend keeps for quantities. */
const SCALE = 18;
const minor = (value) => toMinor(value ?? 0, SCALE);

/** A scaled quantity as a plain decimal string ("2", "1.5"). */
function plain(scaled) {
  const text = fromMinor(scaled, SCALE);
  return text.includes('.') ? text.replace(/0+$/, '').replace(/\.$/, '') : text;
}

/** What is still unfulfilled on an order line (quantity − fulfilledQuantity, as the backend computes it), scaled. */
export function remainingOf(item) {
  const ordered = minor(item.quantity);
  const fulfilled = minor(item.fulfilledQuantity);
  if (ordered === null || fulfilled === null) return 0n;
  const left = ordered - fulfilled;
  return left > 0n ? left : 0n;
}

/** The order lines a new fulfillment can take: `[{ item, remaining }]`, remaining as a decimal string. */
export function plannableItems(order) {
  return (order?.items ?? []).map((item) => ({ item, left: remainingOf(item) })).filter(({ left }) => left > 0n).map(({ item, left }) => ({ item, remaining: plain(left) }));
}

/** Why a shipping method cannot name the provider, or null when it can. */
export const MethodProblem = Object.freeze({
  NO_PROVIDER: 'no-provider', // neither a stall method nor a shipping option with a provider
});

/** The order's shipping methods as plan choices: `{ method, providerId, problem }`. */
export function methodChoices(order) {
  return (order?.shippingMethods ?? []).map((method) => {
    if (!method.providerId) return { method, providerId: null, problem: MethodProblem.NO_PROVIDER };
    return { method, providerId: method.providerId, problem: null };
  });
}

/** The provider of the draft's method, or null while none usable is chosen. */
export function providerOf(draft, choices) {
  return choices.find((c) => c.method.id === draft.methodId && !c.problem)?.providerId ?? null;
}

/** The first draft: every unfulfilled line at its full remaining quantity; the one usable method chosen. */
export function toPlanDraft(order, choices) {
  const usable = choices.filter((c) => !c.problem);
  const quantities = {};
  for (const { item, remaining } of plannableItems(order)) quantities[item.orderItemId] = remaining;
  return { locationId: '', methodId: usable.length === 1 ? usable[0].method.id : '', quantities };
}

/**
 * The location to preselect from the ones serving the chosen provider: the store's default when it is one of them,
 * else the only one, else none.
 */
export function defaultLocation(locations, storeDefault) {
  if (storeDefault && locations.some((l) => l.id === storeDefault)) return storeDefault;
  return locations.length === 1 ? locations[0].id : '';
}

/**
 * Checks a draft. Returns `{ body }` ready to send, or `{ errors }` as `{ formErrors: [], fieldErrors }` with paths
 * `locationId`, `methodId` and `quantity.<orderItemId>`. A blank or zero quantity leaves the line out.
 */
export function checkPlan(draft, order, choices) {
  const fieldErrors = {};
  const formErrors = [];
  if (!draft.locationId) fieldErrors.locationId = ['Choose the stock location the items leave from.'];
  const choice = choices.find((c) => c.method.id === draft.methodId && !c.problem);
  if (!choice) fieldErrors.methodId = ['Choose the shipping method this fulfillment is for.'];

  const items = [];
  for (const { item, remaining } of plannableItems(order)) {
    const text = (draft.quantities[item.orderItemId] ?? '').trim().replace(',', '.');
    if (!text) continue;
    const scaled = toMinor(text, SCALE);
    const path = `quantity.${item.orderItemId}`;
    if (scaled === null) {
      fieldErrors[path] = ['Enter a number, such as 1 or 2.5.'];
      continue;
    }
    if (scaled === 0n) continue;
    if (scaled > minor(remaining)) {
      fieldErrors[path] = [`Enter at most ${remaining}, the quantity not yet fulfilled.`];
      continue;
    }
    items.push({ orderItemId: item.orderItemId, quantity: plain(scaled) });
  }
  if (!items.length && !Object.keys(fieldErrors).some((key) => key.startsWith('quantity.'))) formErrors.push('Enter a quantity for at least one line.');

  if (formErrors.length || Object.keys(fieldErrors).length) return { errors: { formErrors, fieldErrors } };
  // A stall method has no shipping option: the key is left out rather than sent as null.
  const body = { locationId: draft.locationId, providerId: choice.providerId, ...(choice.method.shippingOptionId ? { shippingOptionId: choice.method.shippingOptionId } : {}), items };
  return { body };
}

/** A fresh Idempotency-Key for one plan (the backend accepts 1–255 characters). */
export const newPlanKey = () => `admin-fulfillment-plan-${globalThis.crypto.randomUUID()}`;
