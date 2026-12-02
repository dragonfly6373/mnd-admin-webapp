// Local-day windows for the slot and roster filters (TASK-027). The URL keeps local days ('YYYY-MM-DD'); the backend takes
// instants, inclusive start and exclusive end (RULES §9), and the slot list accepts at most 31 days.
import { createdRange } from '@common/utils/date-range.js';

export const MAX_SLOT_DAYS = 31;
const pad = (n) => String(n).padStart(2, '0');
export const toDay = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const parseDay = (day) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** Today and today + 6 days (the backend's own default is now to now + 7 days). */
export function defaultSlotDays(now = new Date()) {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 6);
  return { from: toDay(now), to: toDay(end) };
}

/** Whole days covered, both ends included; NaN for a malformed day. */
export function daysInRange(from, to) {
  return Math.round((parseDay(to) - parseDay(from)) / 86400000) + 1;
}

/** `{ from, to }` instants for a day range, or `{ error }` when out of order or longer than the slot window. */
export function slotWindow(from, to) {
  if (!from || !to) return { error: 'Choose both days.' };
  if (from > to) return { error: 'The last day cannot be before the first day.' };
  if (daysInRange(from, to) > MAX_SLOT_DAYS) return { error: `Show at most ${MAX_SLOT_DAYS} days at a time.` };
  const range = createdRange(from, to);
  return { from: range.createdFrom, to: range.createdTo };
}

/** Optional roster range: both ends optional, an explicit pair is at most 92 days (backend E17-T06). */
export const MAX_ROSTER_DAYS = 92;
export function rosterWindow(from, to) {
  if (from && to) {
    if (from > to) return { error: 'The last day cannot be before the first day.' };
    if (daysInRange(from, to) > MAX_ROSTER_DAYS) return { error: `Show at most ${MAX_ROSTER_DAYS} days at a time.` };
  }
  const range = createdRange(from, to);
  return { from: range.createdFrom, to: range.createdTo };
}
