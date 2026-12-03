// The slot markdown rule form (TASK-028 slice 1; backend E05-T09 `SlotMarkdownRuleRequest`, `SlotMarkdownTierInput`,
// `SlotPricePreviewRequest`). Percentages are typed with up to two decimals and sent as basis points; the backend still
// decides, these checks only save a round trip.
import { fromMinor, normalizeCurrencyCode, toMinor } from '@common/utils/money.js';
import { fromLocalInput } from './pricing-form.js';

export const KINDS = [{ value: 'FACILITY', label: 'Courts and facilities' }, { value: 'SESSION', label: 'Group sessions' }];
export const WEEKDAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [7, 'Sun']];
export const TIER_MAX = 20;
export const NAME_MAX = 200;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const PERCENT = /^\d{1,3}(\.\d{1,2})?$/;
const WHOLE = /^\d{1,7}$/;

let nextKey = 0;
export const newTierKey = () => `tier-${(nextKey += 1)}`;
export const newTier = () => ({ key: newTierKey(), minMinutes: '0', maxMinutes: '', occupancy: '', discount: '', multiplier: '' });

const percentOf = (bp) => (bp == null ? '' : String(bp / 100));
const bpOf = (text) => Math.round(Number(text) * 100);
const timeOf = (value) => (typeof value === 'string' ? value.slice(0, 5) : '');

export const EMPTY_RULE = Object.freeze({
  name: '', kinds: ['FACILITY'], resourceIds: '', weekdays: [1, 2, 3, 4, 5, 6, 7], windowStart: '06:00', windowEnd: '22:00', validFrom: '', validTo: '',
  currencyCode: '', floorAmount: '', excludesPromotions: false, priority: '0', status: 'draft', tiers: [],
});

/** A stored rule as form text. Tier percentages are shown without trailing zeros. */
export function toRuleForm(rule) {
  if (!rule) return { ...EMPTY_RULE, tiers: [newTier()] };
  return {
    name: rule.name ?? '', kinds: [...(rule.resourceKinds ?? [])], resourceIds: (rule.resourceIds ?? []).join('\n'), weekdays: [...(rule.weekdays ?? [])].sort(),
    windowStart: timeOf(rule.windowStart), windowEnd: timeOf(rule.windowEnd), validFrom: rule.validFrom ?? '', validTo: rule.validTo ?? '',
    currencyCode: rule.currencyCode ?? '', floorAmount: rule.floorAmount == null ? '' : String(rule.floorAmount), excludesPromotions: Boolean(rule.excludesPromotions),
    priority: String(rule.priority ?? 0), status: rule.status ?? 'draft',
    tiers: (rule.tiers ?? []).map((t) => ({
      key: t.id ?? newTierKey(), minMinutes: String(t.minMinutesToStart), maxMinutes: t.maxMinutesToStart == null ? '' : String(t.maxMinutesToStart),
      occupancy: percentOf(t.maxOccupancyBp), discount: percentOf(t.discountBp), multiplier: t.multiplierBp === 10000 ? '' : percentOf(t.multiplierBp),
    })),
  };
}

export const ruleSignature = (f) => JSON.stringify({ ...f, name: f.name.trim(), tiers: f.tiers.map((t) => [t.minMinutes, t.maxMinutes, t.occupancy, t.discount, t.multiplier]) });

const ids = (text) => [...new Set(String(text).split(/[\n,]/).map((v) => v.trim()).filter(Boolean))];

/**
 * Checks the form as the backend does and builds the body. `precisions` maps a currency to its fraction digits.
 * @returns {{ errors: Record<string,string> } | { body: object }}
 */
export function checkRule(f, { precisions = new Map(), version = null } = {}) {
  const errors = {};
  const name = f.name.trim();
  if (!name) errors.name = 'Enter a name.';
  else if (name.length > NAME_MAX) errors.name = `Use at most ${NAME_MAX} characters.`;
  if (f.kinds.length === 0) errors.kinds = 'Pick at least one kind.';
  const resourceIds = ids(f.resourceIds);
  if (resourceIds.length > 200) errors.resourceIds = 'Use at most 200 resources.';
  if (resourceIds.some((id) => id.length > 255)) errors.resourceIds = 'Each resource ID is at most 255 characters.';
  if (f.weekdays.length === 0) errors.weekdays = 'Pick at least one day.';
  if (!TIME.test(f.windowStart)) errors.windowStart = 'Enter the time the window starts.';
  if (!TIME.test(f.windowEnd)) errors.windowEnd = 'Enter the time the window ends.';
  else if (!errors.windowStart && f.windowEnd <= f.windowStart) errors.windowEnd = 'The window must end after it starts.';
  if (f.validFrom && f.validTo && f.validTo < f.validFrom) errors.validTo = 'The last day cannot be before the first day.';
  if (!/^-?\d{1,9}$/.test(f.priority.trim())) errors.priority = 'Enter a whole number (higher wins).';

  const floor = f.floorAmount.trim().replace(',', '.');
  let currency = null;
  if (floor || f.currencyCode.trim()) {
    currency = normalizeCurrencyCode(f.currencyCode);
    if (!currency) errors.currencyCode = 'Enter a 3-letter currency code.';
  }
  let floorText = null;
  if (floor) {
    if (!currency) errors.currencyCode ||= 'A floor needs a currency.';
    else {
      const digits = precisions.get(currency) ?? 0;
      const minor = toMinor(floor, digits);
      if (minor === null) errors.floorAmount = digits === 0 ? 'Enter a whole amount, 0 or more.' : `Enter an amount of 0 or more with at most ${digits} decimals.`;
      else floorText = fromMinor(minor, digits);
    }
  }

  const tiers = [];
  if (f.tiers.length === 0) errors.tiers = 'Add at least one time tier.';
  if (f.tiers.length > TIER_MAX) errors.tiers = `Use at most ${TIER_MAX} tiers.`;
  f.tiers.forEach((t, i) => {
    const at = (field, message) => { errors[`tiers.${i}.${field}`] = message; };
    const min = t.minMinutes.trim();
    const max = t.maxMinutes.trim();
    if (!WHOLE.test(min)) at('minMinutes', 'Enter whole minutes, 0 or more.');
    if (max && (!WHOLE.test(max) || Number(max) < 1)) at('maxMinutes', 'Enter whole minutes above 0, or leave empty for no end.');
    else if (max && WHOLE.test(min) && Number(max) <= Number(min)) at('maxMinutes', 'Must be more than the first value.');
    const discount = t.discount.trim();
    if (!PERCENT.test(discount) || bpOf(discount) > 9999) at('discount', 'Enter a discount from 0 to 99.99 percent.');
    const occupancy = t.occupancy.trim();
    if (occupancy && (!PERCENT.test(occupancy) || bpOf(occupancy) > 10000)) at('occupancy', 'Enter 0 to 100 percent, or leave empty.');
    const multiplier = t.multiplier.trim();
    if (multiplier && (!PERCENT.test(multiplier) || bpOf(multiplier) < 5000 || bpOf(multiplier) > 10000)) at('multiplier', 'Enter 50 to 100 percent, or leave empty.');
    tiers.push({
      minMinutesToStart: Number(min), maxMinutesToStart: max ? Number(max) : null, maxOccupancyBp: occupancy ? bpOf(occupancy) : null,
      discountBp: bpOf(discount || '0'), multiplierBp: multiplier ? bpOf(multiplier) : null,
    });
  });
  // Time ranges of one rule may not overlap (the backend refuses, naming no row); `null` max means no end.
  if (!Object.keys(errors).some((k) => k.startsWith('tiers.')) && f.tiers.length > 1) {
    const sorted = [...tiers].sort((a, b) => a.minMinutesToStart - b.minMinutesToStart);
    for (let i = 1; i < sorted.length; i += 1) {
      const prevEnd = sorted[i - 1].maxMinutesToStart ?? Infinity;
      if (sorted[i].minMinutesToStart < prevEnd) errors.tiers = 'Time ranges of the tiers must not overlap.';
    }
  }
  if (Object.keys(errors).length) return { errors };
  return {
    body: {
      name, resourceKinds: f.kinds, resourceIds: resourceIds.length ? resourceIds : null, weekdays: [...f.weekdays].sort(), windowStart: f.windowStart, windowEnd: f.windowEnd,
      validFrom: f.validFrom || null, validTo: f.validTo || null, currencyCode: currency, floorAmount: floorText, excludesPromotions: f.excludesPromotions,
      priority: Number(f.priority), status: f.status, tiers, ...(version != null && { version }),
    },
  };
}

/** One-line description of a tier for the rule list: "30–120 min before: 20% off". */
export function tierText(t) {
  const range = t.maxMinutesToStart == null ? `${t.minMinutesToStart}+ min before` : `${t.minMinutesToStart}–${t.maxMinutesToStart} min before`;
  const parts = [`${t.discountBp / 100}% off`];
  if (t.multiplierBp != null && t.multiplierBp !== 10000) parts.push(`× ${t.multiplierBp / 10000}`);
  if (t.maxOccupancyBp != null) parts.push(`when at most ${t.maxOccupancyBp / 100}% booked`);
  return `${range}: ${parts.join(', ')}`;
}

/** Checks the preview inputs and builds the body (`SlotPricePreviewRequest`). */
export function checkPreview(f, { precision }) {
  const errors = {};
  if (!f.resourceId.trim()) errors.resourceId = 'Enter a resource ID.';
  const startsAt = fromLocalInput(f.slotStartsAt);
  if (!startsAt) errors.slotStartsAt = 'Enter when the slot starts.';
  if (!f.timeZone.trim()) errors.timeZone = 'Enter a time zone such as Asia/Ho_Chi_Minh.';
  const occupancy = f.occupancy.trim() || '0';
  if (!PERCENT.test(occupancy) || bpOf(occupancy) > 10000) errors.occupancy = 'Enter 0 to 100 percent.';
  const currency = normalizeCurrencyCode(f.currencyCode);
  if (!currency) errors.currencyCode = 'Enter a 3-letter currency code.';
  const minor = toMinor(f.baseAmount.trim().replace(',', '.'), precision);
  if (minor === null) errors.baseAmount = precision === 0 ? 'Enter a whole amount.' : `Enter an amount with at most ${precision} decimals.`;
  if (Object.keys(errors).length) return { errors };
  return {
    body: {
      resourceId: f.resourceId.trim(), resourceKind: f.resourceKind, slotStartsAt: startsAt, timeZone: f.timeZone.trim(), occupancyBp: bpOf(occupancy),
      baseAmount: fromMinor(minor, precision), currencyCode: currency, currencyPrecision: precision,
    },
  };
}
