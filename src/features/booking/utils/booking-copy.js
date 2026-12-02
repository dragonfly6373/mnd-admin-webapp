// Labels and failure wording for the booking screens (TASK-027).
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';
import { describeError } from '@common/components/feedback/ErrorState.jsx';

export const KIND_OPTIONS = [
  { value: 'FACILITY', label: 'Facility (a room or court)' },
  { value: 'PRACTITIONER', label: 'Practitioner (a person)' },
  { value: 'SESSION', label: 'Session (a class or group)' },
];
export const KIND_LABEL = Object.fromEntries(KIND_OPTIONS.map((o) => [o.value, o.label.split(' (')[0]]));

export const SLOT_STATUS = {
  OPEN: { tone: 'success', label: 'Open' },
  CLOSED: { tone: 'neutral', label: 'Closed' },
};

export const BOOKING_STATUS = {
  CONFIRMED: { tone: 'info', label: 'Confirmed' },
  CHECKED_IN: { tone: 'info', label: 'Checked in' },
  COMPLETED: { tone: 'success', label: 'Completed' },
  NO_SHOW: { tone: 'warning', label: 'No-show' },
  CANCELED: { tone: 'neutral', label: 'Canceled' },
};

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const Codes = Object.freeze({ READ: 'booking.read', MANAGE: 'booking.manage' });

const WRITE_BY_KIND = {
  [ErrorKind.FORBIDDEN]: 'Changing booking settings needs the booking manage permission in this store.',
  [ErrorKind.NOT_FOUND]: 'This resource was not found in this store. It may belong to another store.',
};

/** One sentence for a failed booking write. Reasons are the backend's own validation messages (no matching by text). */
export function describeBookingFailure(error) {
  if (!isApiRequestError(error)) return describeError(error).body;
  if (WRITE_BY_KIND[error.kind]) return WRITE_BY_KIND[error.kind];
  if (error.kind === ErrorKind.VALIDATION || error.kind === ErrorKind.UNPROCESSABLE || error.kind === ErrorKind.CONFLICT) {
    return error.formErrors[0] ?? Object.values(error.fieldErrors)[0]?.[0] ?? 'Check the details and try again.';
  }
  return describeError(error).body;
}

const TRANSITION_BY_KIND = {
  [ErrorKind.FORBIDDEN]: 'Changing a booking needs the booking manage permission in this store.',
  [ErrorKind.NOT_FOUND]: 'This booking was not found in this store. The list was refreshed.',
  [ErrorKind.CONFLICT]: 'The booking cannot make this move now: its status or the time window does not allow it. The list was refreshed.',
};

/** One sentence for a refused booking transition (409 = status or time window, never retried blindly). */
export function describeTransitionFailure(error) {
  if (!isApiRequestError(error)) return describeError(error).body;
  if (TRANSITION_BY_KIND[error.kind]) {
    const detail = error.kind === ErrorKind.CONFLICT ? error.formErrors[0] : null;
    return detail ? `${detail} ${TRANSITION_BY_KIND[error.kind]}` : TRANSITION_BY_KIND[error.kind];
  }
  if (error.kind === ErrorKind.VALIDATION || error.kind === ErrorKind.UNPROCESSABLE) {
    return error.formErrors[0] ?? Object.values(error.fieldErrors)[0]?.[0] ?? 'Check the details and try again.';
  }
  return describeError(error).body;
}

export { isUnknownOutcome } from '@common/api/api-error.js';
