// Booking ticket check-in helpers (TASK-055, store ADR-100). The token is opaque: it is never parsed, logged, put in a
// URL or kept in storage; the screen holds it in component state only and clears it after a check-in.
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';
import { describeError } from '@common/components/feedback/ErrorState.jsx';

/** The store allows up to 128 characters (treated as opaque); the field is trimmed of whitespace only. */
export const TOKEN_MAX = 128;
export const cleanToken = (text) => String(text ?? '').trim();

/** The backend's stable `reason` of the first error, when it named one (`ticketNotFound`, `ticketExpired`). */
export const ticketReason = (error) => (isApiRequestError(error) ? error.errors.find((e) => typeof e.reason === 'string')?.reason ?? null : null);

/** One sentence for a failed ticket resolve. Branches on status and `reason`, never on message text. */
export function describeTicketFailure(error) {
  if (!isApiRequestError(error)) return describeError(error).body;
  const reason = ticketReason(error);
  if (error.kind === ErrorKind.NOT_FOUND || reason === 'ticketNotFound') return 'Ticket not found. It is unknown, belongs to another store, or was replaced or used. Ask the guest to open the latest ticket.';
  if (error.kind === ErrorKind.CONFLICT || reason === 'ticketExpired') return 'This ticket has expired: its slot has ended.';
  if (error.kind === ErrorKind.FORBIDDEN) return 'Resolving a ticket needs the booking read permission in this store.';
  if (error.kind === ErrorKind.VALIDATION) return 'Enter the ticket code exactly as shown, up to 128 characters.';
  return describeError(error).body;
}

const CHECK_IN_BY_KIND = {
  [ErrorKind.FORBIDDEN]: 'Checking in needs the booking manage permission in this store.',
  [ErrorKind.NOT_FOUND]: 'This booking was not found in this store. Scan the ticket again.',
  [ErrorKind.CONFLICT]: 'The guest cannot be checked in now: the booking status or the time window does not allow it (check-in opens shortly before the slot starts and closes when it ends).',
};

/** One sentence for a refused check-in. */
export function describeCheckInFailure(error) {
  if (isApiRequestError(error) && CHECK_IN_BY_KIND[error.kind]) return CHECK_IN_BY_KIND[error.kind];
  return isApiRequestError(error) && error.formErrors[0] ? error.formErrors[0] : describeError(error).body;
}

/** What staff should know about a resolved ticket whose booking cannot be checked in. */
export const NOT_CHECKABLE = {
  CHECKED_IN: 'This guest is already checked in.',
  COMPLETED: 'This booking is already completed.',
  NO_SHOW: 'This booking was marked as a no-show.',
  CANCELED: 'This booking was canceled.',
};

/** Camera scanning exists only where the browser has the native `BarcodeDetector` (no library, no fallback decoder). */
export function canScanWithCamera(env = globalThis) {
  return typeof env.BarcodeDetector === 'function' && typeof env.navigator?.mediaDevices?.getUserMedia === 'function';
}
