// Weekly schedule rows and blackout checks (TASK-027). Limits mirror `ScheduleRuleInput` / `ScheduleRequest` /
// `BlackoutRequest` (E17-T02): at most 50 rules, weekday 1 (Monday) to 7, `closesAt` after `opensAt`, rules that
// overlap on a weekday are refused (400 `rulesOverlap`).
import { fromTimeInput, toTimeInput } from './time-zone.js';

export const RULE_MAX = 50;
export const REASON_MAX = 500;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

let counter = 0;
export const newRuleKey = () => `rule-${(counter += 1)}`;
export const newRule = (weekday = 1) => ({ key: newRuleKey(), weekday: String(weekday), opensAt: '09:00', closesAt: '17:00', validFrom: '', validTo: '' });

/** Saved `ScheduleRuleView`s -> editable rows. */
export const toRuleRows = (rules) => (rules ?? []).map((r) => ({ key: newRuleKey(), weekday: String(r.weekday), opensAt: toTimeInput(r.opensAt), closesAt: toTimeInput(r.closesAt), validFrom: r.validFrom ?? '', validTo: r.validTo ?? '' }));

const minutes = (time) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};
const overlaps = (a, b) => minutes(a.opensAt) < minutes(b.closesAt) && minutes(b.opensAt) < minutes(a.closesAt);
const rangesOverlap = (a, b) => (!a.validTo || !b.validFrom || b.validFrom <= a.validTo) && (!b.validTo || !a.validFrom || a.validFrom <= b.validTo);

/** Errors by `rules.<index>.<field>`; also flags overlapping rows on one weekday. Empty when fine. */
export function validateRules(rows) {
  const errors = {};
  if (rows.length > RULE_MAX) errors.rules = `Use at most ${RULE_MAX} rules.`;
  rows.forEach((row, i) => {
    const at = (field) => `rules.${i}.${field}`;
    if (!/^\d{2}:\d{2}$/.test(row.opensAt)) errors[at('opensAt')] = 'Enter the opening time.';
    if (!/^\d{2}:\d{2}$/.test(row.closesAt)) errors[at('closesAt')] = 'Enter the closing time.';
    if (!errors[at('opensAt')] && !errors[at('closesAt')] && minutes(row.closesAt) <= minutes(row.opensAt)) errors[at('closesAt')] = 'Closing must be after opening.';
    if (row.validFrom && !DAY.test(row.validFrom)) errors[at('validFrom')] = 'Enter a valid date.';
    if (row.validTo && !DAY.test(row.validTo)) errors[at('validTo')] = 'Enter a valid date.';
    if (!errors[at('validFrom')] && !errors[at('validTo')] && row.validFrom && row.validTo && row.validTo < row.validFrom) errors[at('validTo')] = 'The end date cannot be before the start date.';
  });
  rows.forEach((row, i) => {
    for (let j = 0; j < i; j += 1) {
      const other = rows[j];
      if (errors[`rules.${i}.closesAt`] || errors[`rules.${j}.closesAt`] || errors[`rules.${i}.opensAt`] || errors[`rules.${j}.opensAt`]) continue;
      if (other.weekday === row.weekday && overlaps(other, row) && rangesOverlap(other, row) && !errors[`rules.${i}.opensAt`]) {
        errors[`rules.${i}.opensAt`] = `Overlaps row ${j + 1} on the same weekday.`;
      }
    }
  });
  return errors;
}

/** Rows -> the `PUT` body. Blank dates are left out (the backend defaults `validFrom` to today; `validTo` open-ended). */
export function toScheduleBody(rows) {
  return {
    rules: rows.map((r) => {
      const rule = { weekday: Number(r.weekday), opensAt: fromTimeInput(r.opensAt), closesAt: fromTimeInput(r.closesAt) };
      if (r.validFrom) rule.validFrom = r.validFrom;
      if (r.validTo) rule.validTo = r.validTo;
      return rule;
    }),
  };
}

/** Maps a backend path ("rules[2].closesAt") to the row error key ("rules.2.closesAt"). */
export const pathKey = (path) => path.replace(/\[(\d+)\]/g, '.$1');

/** Blackout draft checks: `startsAt`/`endsAt` are local `datetime-local` values; the end must be after the start. */
export function validateBlackout({ startsAt, endsAt, reason }) {
  const errors = {};
  const from = startsAt ? new Date(startsAt) : null;
  const to = endsAt ? new Date(endsAt) : null;
  if (!from || Number.isNaN(from.getTime())) errors.startsAt = 'Enter when the closure starts.';
  if (!to || Number.isNaN(to.getTime())) errors.endsAt = 'Enter when the closure ends.';
  if (!errors.startsAt && !errors.endsAt && to <= from) errors.endsAt = 'The end must be after the start.';
  if (reason.length > REASON_MAX) errors.reason = `Use at most ${REASON_MAX} characters.`;
  return errors;
}

/** Blackout draft -> the `POST` body (UTC instants). A blank reason is left out. */
export function toBlackoutBody({ startsAt, endsAt, reason }) {
  const body = { startsAt: new Date(startsAt).toISOString(), endsAt: new Date(endsAt).toISOString() };
  if (reason.trim()) body.reason = reason.trim();
  return body;
}
