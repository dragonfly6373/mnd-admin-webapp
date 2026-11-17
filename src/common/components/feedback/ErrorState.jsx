import { ErrorKind, isApiRequestError } from '../../api/api-error.js';

// Copy per failure kind. Backend messages are shown only where they describe the user's own action
// (validation, domain rules, conflicts); infrastructure failures get our own wording.
const COPY = {
  [ErrorKind.UNAUTHORIZED]: { title: 'Session expired', body: 'Sign in again to continue.' },
  [ErrorKind.FORBIDDEN]: { title: 'Access denied', body: 'You do not have permission to view or change this.' },
  [ErrorKind.NOT_FOUND]: { title: 'Not found', body: 'This item does not exist or was removed.' },
  [ErrorKind.RATE_LIMITED]: { title: 'Too many requests', body: 'Wait a moment, then try again.' },
  [ErrorKind.SERVER]: { title: 'Something went wrong', body: 'The server could not complete the request. Try again in a moment.' },
  [ErrorKind.NETWORK]: { title: 'Cannot reach the server', body: 'Check your connection, then try again.' },
};
const USE_BACKEND_MESSAGE = new Set([ErrorKind.VALIDATION, ErrorKind.UNPROCESSABLE, ErrorKind.CONFLICT, ErrorKind.HTTP]);
const RETRYABLE = new Set([ErrorKind.SERVER, ErrorKind.NETWORK, ErrorKind.RATE_LIMITED]);

export function describeError(error) {
  if (!isApiRequestError(error)) {
    return { title: 'Something went wrong', body: 'An unexpected error occurred. Reload the page and try again.', retryable: true };
  }
  if (error.isStepUpRequired) {
    return { title: 'Verification required', body: 'Confirm your identity to complete this action.', retryable: false };
  }
  if (USE_BACKEND_MESSAGE.has(error.kind)) {
    const messages = [...error.formErrors, ...Object.entries(error.fieldErrors).map(([f, m]) => `${f}: ${m.join(', ')}`)];
    return {
      title: error.kind === ErrorKind.CONFLICT ? 'This changed elsewhere' : 'The request could not be completed',
      body: messages.length ? messages.join(' ') : 'Check the information and try again.',
      retryable: false,
    };
  }
  return { ...(COPY[error.kind] ?? COPY[ErrorKind.SERVER]), retryable: RETRYABLE.has(error.kind) };
}

/** Page/section-level failure message. Never looks like success; offers retry only for transient failures. */
export function ErrorState({ error, onRetry }) {
  const { title, body, retryable } = describeError(error);
  const requestId = isApiRequestError(error) ? error.requestId : null;
  return (
    <div className="alert alert--danger stack" role="alert">
      <p><strong>{title}.</strong> {body}</p>
      {requestId && <p className="text-small">Reference: <code>{requestId}</code></p>}
      {retryable && onRetry && (
        <div className="inline">
          <button className="button" type="button" onClick={onRetry}>Try again</button>
        </div>
      )}
    </div>
  );
}
