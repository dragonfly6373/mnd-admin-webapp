// Form helpers shared by the pricing screens (TASK-008 slice 2). The backend checks everything again and is final.

/** Backend attribute pattern (`StaffPriceListRuleInput`, `StaffPromotionRuleInput`, budgets). */
export const ATTRIBUTE = /^[a-z][a-z0-9_.]{0,99}$/;
export const ATTRIBUTE_HELP = 'Lower-case letters, digits, "_" or "." starting with a letter, such as customer_group_id.';
export const RULE_MAX = 50;
export const VALUES_MAX = 100;
const pad = (n) => String(n).padStart(2, '0');

/** An instant from the API -> the value of a local `datetime-local` input (minute precision), or ''. */
export function toLocalInput(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** A local `datetime-local` value -> an ISO instant with offset (UTC), or null when blank or not a date. */
export function fromLocalInput(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Values typed one per line or separated by commas -> trimmed, non-empty, unique, in order. */
export function splitValues(text) {
  return [...new Set(String(text ?? '').split(/[\n,]/).map((v) => v.trim()).filter(Boolean))];
}

/** Saved values -> the text of the values field (one per line). */
export const joinValues = (values) => (values ?? []).join('\n');

/** The window's end must be after its start (backend: `starts_at < ends_at`). Returns an error text or null. */
export function windowError(startsAt, endsAt) {
  const [from, to] = [fromLocalInput(startsAt), fromLocalInput(endsAt)];
  if (startsAt && !from) return 'Enter a valid start.';
  if (endsAt && !to) return 'Enter a valid end.';
  if (from && to && new Date(to) <= new Date(from)) return 'The end must be after the start.';
  return null;
}

let nextKey = 0;
export const newKey = (prefix) => `${prefix}-${(nextKey += 1)}`;

/** The error key of one row's field: "rules.2.values". */
export const errorKey = (list, index, field) => `${list}.${index}.${field}`;

/** Maps a backend path ("rules[2].values", "prices[0].amount") to the form's error key ("rules.2.values"). */
export function pathKey(path) {
  return path.replace(/\[(\d+)\]/g, '.$1');
}

/** Optional text -> trimmed, or null when blank (the backend treats a field as the new value). */
export const textOrNull = (value) => {
  const text = String(value ?? '').trim();
  return text || null;
};
