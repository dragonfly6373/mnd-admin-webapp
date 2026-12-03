// The slot price override form (TASK-028 slice 2; backend E05-T09 `SlotPriceOverrideRequest`). The backend still decides;
// these checks only save a round trip.
import { fromMinor, normalizeCurrencyCode, toMinor } from '@common/utils/money.js';
import { splitValues } from './pricing-form.js';

export const OVERRIDE_MODES = [{ value: 'FIXED', label: 'Fixed price' }, { value: 'NO_MARKDOWN', label: 'No markdown (base price)' }];
export const REASON_MAX = 500;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const timeOf = (value) => (typeof value === 'string' ? value.slice(0, 5) : '');

export const EMPTY_OVERRIDE = Object.freeze({
  kinds: [], resourceIds: '', slotDateFrom: '', slotDateTo: '', windowStart: '', windowEnd: '', mode: 'FIXED', currencyCode: '', amount: '', reason: '', priority: '0', status: 'draft',
});

/** A stored override as form text. */
export function toOverrideForm(o) {
  if (!o) return { ...EMPTY_OVERRIDE, kinds: [] };
  return {
    kinds: [...(o.resourceKinds ?? [])], resourceIds: (o.resourceIds ?? []).join('\n'), slotDateFrom: o.slotDateFrom ?? '', slotDateTo: o.slotDateTo ?? '',
    windowStart: timeOf(o.windowStart), windowEnd: timeOf(o.windowEnd), mode: o.mode ?? 'FIXED', currencyCode: o.currencyCode ?? '',
    amount: o.amount == null ? '' : String(o.amount), reason: o.reason ?? '', priority: String(o.priority ?? 0), status: o.status ?? 'draft',
  };
}

export const overrideSignature = (f) => JSON.stringify({ ...f, reason: f.reason.trim() });

/**
 * Checks the form and builds the body. `precisions` maps a currency to its fraction digits.
 * @returns {{ errors: Record<string,string> } | { body: object }}
 */
export function checkOverride(f, { precisions = new Map(), version = null } = {}) {
  const errors = {};
  const resourceIds = splitValues(f.resourceIds);
  if (resourceIds.length > 200) errors.resourceIds = 'Use at most 200 resources.';
  if (resourceIds.some((id) => id.length > 255)) errors.resourceIds = 'Each resource ID is at most 255 characters.';
  if (!f.slotDateFrom) errors.slotDateFrom = 'Enter the first slot date.';
  if (!f.slotDateTo) errors.slotDateTo = 'Enter the last slot date.';
  else if (f.slotDateFrom && f.slotDateTo < f.slotDateFrom) errors.slotDateTo = 'The last date cannot be before the first date.';
  const hasStart = f.windowStart !== '';
  const hasEnd = f.windowEnd !== '';
  if (hasStart !== hasEnd) errors[hasStart ? 'windowEnd' : 'windowStart'] = 'Give both times of the window, or neither.';
  else if (hasStart && (!TIME.test(f.windowStart) || !TIME.test(f.windowEnd))) errors.windowStart = 'Enter the window as times.';
  else if (hasStart && f.windowEnd <= f.windowStart) errors.windowEnd = 'The window must end after it starts.';
  if (f.reason.trim().length > REASON_MAX) errors.reason = `Use at most ${REASON_MAX} characters.`;
  if (!/^-?\d{1,9}$/.test(f.priority.trim())) errors.priority = 'Enter a whole number (higher wins).';

  let currency = null;
  let amountText = null;
  if (f.mode === 'FIXED') {
    currency = normalizeCurrencyCode(f.currencyCode);
    if (!currency) errors.currencyCode = 'Enter a 3-letter currency code.';
    const amount = f.amount.trim().replace(',', '.');
    if (!amount) errors.amount = 'Enter the fixed price.';
    else if (currency) {
      const digits = precisions.get(currency) ?? 0;
      const minor = toMinor(amount, digits);
      if (minor === null) errors.amount = digits === 0 ? 'Enter a whole amount, 0 or more.' : `Enter an amount of 0 or more with at most ${digits} decimals.`;
      else amountText = fromMinor(minor, digits);
    }
  }
  if (Object.keys(errors).length) return { errors };
  return {
    body: {
      resourceKinds: f.kinds.length ? f.kinds : null, resourceIds: resourceIds.length ? resourceIds : null, slotDateFrom: f.slotDateFrom, slotDateTo: f.slotDateTo,
      windowStart: hasStart ? f.windowStart : null, windowEnd: hasEnd ? f.windowEnd : null, mode: f.mode, currencyCode: currency, amount: amountText,
      reason: f.reason.trim() || null, priority: Number(f.priority), status: f.status, ...(version != null && { version }),
    },
  };
}

/** One line for the list: "Fixed 150,000 VND" or "No markdown". */
export function overrideSummary(o) {
  return o.mode === 'FIXED' ? `Fixed ${o.amount} ${o.currencyCode}` : 'No markdown';
}
