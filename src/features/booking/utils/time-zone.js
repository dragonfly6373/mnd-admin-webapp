// Time helpers for booking (TASK-027). A resource has an IANA time zone; its schedule and slots are read in it.

/** Whether the browser knows this IANA zone. */
export function isTimeZone(value) {
  if (!value || typeof value !== 'string') return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** An instant, written in a zone: "Mon, 14 Dec 2026, 09:00". Falls back to the browser zone for an unknown zone. */
export function formatInZone(value, timeZone) {
  const date = value instanceof Date ? value : new Date(value);
  if (value == null || Number.isNaN(date.getTime())) return '—';
  const zone = isTimeZone(timeZone) ? timeZone : undefined;
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: zone }).format(date);
}

/** Backend `HH:mm:ss` (or `HH:mm`) -> the value of a `time` input (`HH:mm`). */
export const toTimeInput = (value) => String(value ?? '').slice(0, 5);

/** A `time` input value -> the backend's `HH:mm:ss`. */
export const fromTimeInput = (value) => (/^\d{2}:\d{2}$/.test(value) ? `${value}:00` : value);
