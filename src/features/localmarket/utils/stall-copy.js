// Labels and failure wording for local market screens (TASK-022).
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';
import { describeError } from '@common/components/feedback/ErrorState.jsx';

export const STALL_STATUS = {
  PENDING: { tone: 'warning', label: 'Pending review' },
  VERIFIED: { tone: 'success', label: 'Verified' },
  REJECTED: { tone: 'danger', label: 'Rejected' },
  SUSPENDED: { tone: 'neutral', label: 'Suspended' },
};

/** The backend answers 404 for every local market route while its switch is off. */
export const MODULE_OFF =
  'Local market may be switched off on this backend (store.localmarket.enabled). Ask the platform team if you expected it to be on.';

const BY_KIND = {
  [ErrorKind.FORBIDDEN]: 'You need the platform local market permission, which also needs two-step verification on your account.',
  [ErrorKind.NOT_FOUND]: 'This stall was not found: it was removed, or local market was switched off. The list was refreshed.',
  [ErrorKind.CONFLICT]: 'Someone else already reviewed this stall, so its status has changed. The list was refreshed.',
};

const PROFILE_BY_KIND = {
  [ErrorKind.FORBIDDEN]: 'Changing the stall profile needs the local market manage permission in this store.',
  [ErrorKind.NOT_FOUND]: 'This store no longer has a stall, or local market was switched off.',
};

/** One sentence for a failed review action or profile save; `scope` is 'review' | 'profile'. */
export function describeStallFailure(error, scope = 'review') {
  if (!isApiRequestError(error)) return describeError(error).body;
  const byKind = scope === 'profile' ? PROFILE_BY_KIND : BY_KIND;
  if (byKind[error.kind]) return byKind[error.kind];
  if (error.kind === ErrorKind.VALIDATION || error.kind === ErrorKind.UNPROCESSABLE) {
    return error.formErrors[0] ?? Object.values(error.fieldErrors)[0]?.[0] ?? 'Check the details and try again.';
  }
  return describeError(error).body;
}

/** Network and server failures leave the outcome unknown; the same request can be sent again. */
export { isUnknownOutcome } from '@common/api/api-error.js';

/** One sentence for a failed cluster read or save (a duplicate code is a 409). */
export function describeClusterFailure(error) {
  if (!isApiRequestError(error)) return describeError(error).body;
  if (error.kind === ErrorKind.FORBIDDEN) return 'You need the platform local market permission, which also needs two-step verification on your account.';
  if (error.kind === ErrorKind.NOT_FOUND) return 'This cluster was not found: it was removed, or local market was switched off.';
  if (error.kind === ErrorKind.CONFLICT) return error.formErrors[0] ?? 'A live cluster already uses this code.';
  if (error.kind === ErrorKind.VALIDATION || error.kind === ErrorKind.UNPROCESSABLE) {
    return error.formErrors[0] ?? Object.values(error.fieldErrors)[0]?.[0] ?? 'Check the details and try again.';
  }
  return describeError(error).body;
}

/** One sentence for a failed photo review (approve or reject). */
export function describePhotoReviewFailure(error) {
  if (!isApiRequestError(error)) return describeError(error).body;
  if (error.kind === ErrorKind.FORBIDDEN) return 'You need the platform local market permission, which also needs two-step verification on your account.';
  if (error.kind === ErrorKind.NOT_FOUND) return `This photo was not found: the stall removed it, or local market was switched off. The list was refreshed. ${MODULE_OFF}`;
  if (error.kind === ErrorKind.CONFLICT) return error.formErrors[0] ?? 'The photo cannot be approved now: its images were erased after rejection, or the stall already has six live photos. The list was refreshed.';
  if (error.kind === ErrorKind.VALIDATION || error.kind === ErrorKind.UNPROCESSABLE) return error.formErrors[0] ?? Object.values(error.fieldErrors)[0]?.[0] ?? 'Check the details and try again.';
  return describeError(error).body;
}

/** One sentence for a failed intent rule write (a 409 means the dictionary holds 500 rules). */
export function describeIntentFailure(error) {
  if (!isApiRequestError(error)) return describeError(error).body;
  if (error.kind === ErrorKind.FORBIDDEN) return 'You need the platform local market permission, which also needs two-step verification on your account.';
  if (error.kind === ErrorKind.NOT_FOUND) return `This rule was not found: someone deleted it, or local market was switched off. The list was refreshed. ${MODULE_OFF}`;
  if (error.kind === ErrorKind.CONFLICT) return error.formErrors[0] ?? 'The dictionary already holds 500 rules. Delete one first.';
  if (error.kind === ErrorKind.VALIDATION || error.kind === ErrorKind.UNPROCESSABLE) return error.formErrors[0] ?? Object.values(error.fieldErrors)[0]?.[0] ?? 'Check the details and try again.';
  return describeError(error).body;
}
