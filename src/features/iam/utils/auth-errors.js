// Wording for failures in the sign-in and verification steps. Generic copy (e.g. a 401 reads as
// "Session expired") is wrong here: in these steps a 401 means a rejected identity or code.
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';

const BY_STEP = {
  idp: { [ErrorKind.UNAUTHORIZED]: 'The identity provider did not complete the sign-in.' },
  login: {
    [ErrorKind.UNAUTHORIZED]: 'This account could not be signed in. It may not be registered for admin access.',
    [ErrorKind.FORBIDDEN]: 'This account is not allowed to sign in here.',
  },
  challenge: { [ErrorKind.UNAUTHORIZED]: 'This sign-in step timed out. Sign in again to continue.' },
  mfa: {
    [ErrorKind.UNAUTHORIZED]:
      'That code was not accepted. Check your authenticator app and try again. After several failed attempts, codes are locked for a while; if it keeps failing, start over.',
  },
  'device-request': {},
  'device-code': {
    [ErrorKind.VALIDATION]: 'That code is not correct. Check the text message and try again.',
    [ErrorKind.CONFLICT]: 'That code has expired or was already used. Send a new code.',
  },
  'step-up': {
    [ErrorKind.VALIDATION]: 'That code is not correct. Try again.',
    [ErrorKind.UNAUTHORIZED]: 'That code was not accepted. Try again.',
    [ErrorKind.CONFLICT]: 'That code has expired or was already used. Request a new one.',
  },
  // InvitationService answers every rejection (unknown, expired, used, other email) with 410.
  invite: {
    [ErrorKind.CONFLICT]:
      'This invitation is invalid, expired, already accepted, or for a different email address. Ask an administrator for a new one.',
  },
};

const COMMON = {
  [ErrorKind.RATE_LIMITED]: 'Too many attempts. Wait a minute, then try again.',
  [ErrorKind.SERVER]: 'The server could not complete this step. Try again in a moment.',
  [ErrorKind.NETWORK]: 'Cannot reach the server. Check your connection, then try again.',
};

/** @returns {{ message: string, requestId: string|null }} */
export function describeAuthFailure(failure) {
  if (!failure) return null;
  const { step, error } = failure;
  if (!isApiRequestError(error)) {
    return { message: 'Sign-in could not be completed. Try again.', requestId: null };
  }
  const message =
    BY_STEP[step]?.[error.kind] ??
    COMMON[error.kind] ??
    (error.formErrors[0] || 'This step could not be completed. Try again.');
  return { message, requestId: error.requestId };
}
