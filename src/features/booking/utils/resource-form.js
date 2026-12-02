// Draft, checks and request bodies for the booking resource form (TASK-027). Limits mirror `BookingResourceRequest`
// and `BookingResourcePatch` (E17-T02); the backend checks everything again and is final.
import { isTimeZone } from './time-zone.js';

export const NAME_MAX = 200;
export const SLOT_MINUTES = { min: 5, max: 1440 };
export const BUFFER_MINUTES = { min: 0, max: 720 };
export const COUNT = { min: 1, max: 10000 };

export const emptyResource = () => ({ name: '', kind: 'FACILITY', timeZone: 'Asia/Ho_Chi_Minh', slotMinutes: '60', bufferMinutes: '', capacity: '', minParticipants: '', variantId: '', stockLocationId: '', active: true });

/** A saved resource -> the form draft (numbers as text). */
export const toResourceDraft = (resource) => ({
  name: resource.name ?? '',
  kind: resource.kind,
  timeZone: resource.timeZone,
  slotMinutes: String(resource.slotMinutes),
  bufferMinutes: String(resource.bufferMinutes),
  capacity: String(resource.capacity),
  minParticipants: resource.minParticipants == null ? '' : String(resource.minParticipants),
  variantId: resource.variantId ?? '',
  stockLocationId: resource.stockLocationId ?? '',
  active: Boolean(resource.active),
});

const INTEGER = /^\d+$/;

function checkInt(text, { min, max }, label, required) {
  const value = String(text ?? '').trim();
  if (!value) return required ? `Enter ${label}.` : null;
  if (!INTEGER.test(value)) return `${label[0].toUpperCase()}${label.slice(1)} must be a whole number.`;
  const n = Number(value);
  return n < min || n > max ? `${label[0].toUpperCase()}${label.slice(1)} must be between ${min} and ${max}.` : null;
}

/** Client checks; returns `{ field: message }` (empty when fine). `creating` also checks kind and zone. */
export function validateResource(draft, { creating }) {
  const errors = {};
  const name = draft.name.trim();
  if (!name) errors.name = 'Enter a name.';
  else if (name.length > NAME_MAX) errors.name = `Use at most ${NAME_MAX} characters.`;
  if (creating) {
    if (!draft.kind) errors.kind = 'Choose a kind.';
    if (!isTimeZone(draft.timeZone.trim())) errors.timeZone = 'Enter an IANA time zone such as Asia/Ho_Chi_Minh.';
  }
  const rules = [
    ['slotMinutes', SLOT_MINUTES, 'the slot length in minutes', true],
    ['bufferMinutes', BUFFER_MINUTES, 'the buffer in minutes', false],
    ['capacity', COUNT, 'the capacity', false],
    ['minParticipants', COUNT, 'the minimum participants', false],
  ];
  for (const [key, range, label, required] of rules) {
    const message = checkInt(draft[key], range, label, required);
    if (message) errors[key] = message;
  }
  if (!errors.capacity && !errors.minParticipants && draft.capacity.trim() && draft.minParticipants.trim() && Number(draft.minParticipants) > Number(draft.capacity)) {
    errors.minParticipants = 'The minimum cannot be above the capacity.';
  }
  return errors;
}

const optionalInt = (text) => (String(text).trim() ? Number(text) : undefined);
const optionalText = (text) => (String(text).trim() || undefined);

/** The `POST` body: optional fields are left out when blank so the backend's defaults apply. */
export function toCreateBody(draft) {
  const body = {
    name: draft.name.trim(),
    kind: draft.kind,
    timeZone: draft.timeZone.trim(),
    slotMinutes: Number(draft.slotMinutes),
    bufferMinutes: optionalInt(draft.bufferMinutes),
    capacity: optionalInt(draft.capacity),
    minParticipants: optionalInt(draft.minParticipants),
    variantId: optionalText(draft.variantId),
    stockLocationId: optionalText(draft.stockLocationId),
    active: draft.active,
  };
  return Object.fromEntries(Object.entries(body).filter(([, v]) => v !== undefined));
}

/**
 * The `PATCH` body: only changed fields, or `null` when nothing changed. The minimum is removed with
 * `clearMinParticipants`; the variant and venue links can be set but not cleared once given.
 */
export function diffResource(saved, draft) {
  const before = toResourceDraft(saved);
  const body = {};
  if (draft.name.trim() !== before.name) body.name = draft.name.trim();
  for (const key of ['slotMinutes', 'bufferMinutes', 'capacity']) {
    if (draft[key].trim() !== before[key] && draft[key].trim()) body[key] = Number(draft[key]);
  }
  if (draft.minParticipants.trim() !== before.minParticipants) {
    if (draft.minParticipants.trim()) body.minParticipants = Number(draft.minParticipants);
    else body.clearMinParticipants = true;
  }
  for (const key of ['variantId', 'stockLocationId']) {
    if (!before[key] && draft[key].trim()) body[key] = draft[key].trim();
  }
  if (draft.active !== before.active) body.active = draft.active;
  return Object.keys(body).length ? body : null;
}
