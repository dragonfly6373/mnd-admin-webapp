// The "Plan fulfillment" form (TASK-011, backend E09-T06). Quantities are exact decimals (BigDecimal on the backend):
// checked as scaled BigInts and sent as strings, never through floating point (RULES §9).
//
// The plan needs a provider, and no backend route lists providers or which locations they serve. The only source is
// the order's shipping method: its `shippingOptionId` names a shipping option, whose `providerId` the backend also
// requires to match (FulfillmentExecutionService.validateShippingOption). See ADMIN-REQ-2026-11-27-fulfillment-provider-reads.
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
  NO_OPTION: 'no-option', // the method was not made from a shipping option
  UNKNOWN_OPTION: 'unknown-option', // the option is not in the shipping option list (deleted, or beyond the pages read)
  NO_PROVIDER: 'no-provider', // the option names no provider
});

/**
 * The order's shipping methods as plan choices: `{ method, option, providerId, problem }`. `options` is a Map
 * id → shipping option (from `findShippingOptions`).
 */
export function methodChoices(order, options) {
  return (order?.shippingMethods ?? []).map((method) => {
    if (!method.shippingOptionId) return { method, option: null, providerId: null, problem: MethodProblem.NO_OPTION };
    const option = options.get(method.shippingOptionId) ?? null;
    if (!option) return { method, option: null, providerId: null, problem: MethodProblem.UNKNOWN_OPTION };
    if (!option.providerId) return { method, option, providerId: null, problem: MethodProblem.NO_PROVIDER };
    return { method, option, providerId: option.providerId, problem: null };
  });
}

/** The first draft: every unfulfilled line at its full remaining quantity; the one usable method chosen. */
export function toPlanDraft(order, choices, defaultLocationId = '') {
  const usable = choices.filter((c) => !c.problem);
  const quantities = {};
  for (const { item, remaining } of plannableItems(order)) quantities[item.orderItemId] = remaining;
  return { locationId: defaultLocationId ?? '', methodId: usable.length === 1 ? usable[0].method.id : '', quantities };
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
  const body = { locationId: draft.locationId, providerId: choice.providerId, shippingOptionId: choice.method.shippingOptionId, items };
  return { body };
}

/** A fresh Idempotency-Key for one plan (the backend accepts 1–255 characters). */
export const newPlanKey = () => `admin-fulfillment-plan-${globalThis.crypto.randomUUID()}`;
