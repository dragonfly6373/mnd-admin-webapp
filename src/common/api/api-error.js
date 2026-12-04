// Error model for the backend envelope `{ data, meta, errors: [{ code, message }] }`.
// Contract source: mnd-store-api `common.api.ApiResponse`, `ApiError`, `ApiErrorCode`,
// `common.exception.ApiExceptionHandler`, and ADR-032 (status subclasses).
// Plain module: no React imports (enforced by eslint.config.js).

/** Backend `ApiErrorCode` values. */
export const ApiErrorCode = Object.freeze({
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED', // 401 after the IAM cutover (store-api run 30); until then 401 carries VALIDATION_ERROR
  FORBIDDEN: 'FORBIDDEN', // 403, same switch. The app branches on the HTTP status, so both codes are accepted.
  DOMAIN_CONFLICT: 'DOMAIN_CONFLICT',
  STEP_UP_REQUIRED: 'STEP_UP_REQUIRED',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
});

/** How the UI should treat a failure. Derived from the HTTP status, never from the message text. */
export const ErrorKind = Object.freeze({
  VALIDATION: 'validation', // 400: malformed request or invalid fields
  UNAUTHORIZED: 'unauthorized', // 401: missing/expired credential
  FORBIDDEN: 'forbidden', // 403: authenticated but not allowed (or step-up required)
  NOT_FOUND: 'not-found', // 404
  CONFLICT: 'conflict', // 409, 410: state changed or resource gone
  UNPROCESSABLE: 'unprocessable', // 422: well-formed, but the current domain state does not allow it
  RATE_LIMITED: 'rate-limited', // 429
  HTTP: 'http', // any other 4xx
  SERVER: 'server', // 5xx, or a response that is not a readable envelope
  NETWORK: 'network', // no response at all
});

export function kindForStatus(status) {
  if (status === 400) return ErrorKind.VALIDATION;
  if (status === 401) return ErrorKind.UNAUTHORIZED;
  if (status === 403) return ErrorKind.FORBIDDEN;
  if (status === 404) return ErrorKind.NOT_FOUND;
  if (status === 409 || status === 410) return ErrorKind.CONFLICT;
  if (status === 422) return ErrorKind.UNPROCESSABLE;
  if (status === 429) return ErrorKind.RATE_LIMITED;
  if (status >= 500) return ErrorKind.SERVER;
  return ErrorKind.HTTP;
}

// The backend encodes field errors as "<path>: <reason>", e.g. "orders[1].action: has an unsupported value".
// A structured `field` property has been requested (ADMIN-REQ-2026-11-17-structured-field-errors); it wins when present.
const FIELD_MESSAGE = /^([A-Za-z_$][\w$]*(?:\[\d+\]|\.[A-Za-z_$][\w$]*)*): (.+)$/s;

/**
 * Splits backend errors into per-field messages and form-level messages.
 * A structured `field` is always honoured. With `parseMessages`, `VALIDATION_ERROR` messages are also
 * parsed for a "<path>: <reason>" prefix (only for 400, where the backend uses that format).
 * @returns {{ fieldErrors: Record<string, string[]>, formErrors: string[] }}
 */
export function splitValidationErrors(errors, { parseMessages = true } = {}) {
  const fieldErrors = {};
  const formErrors = [];
  for (const error of errors) {
    const message = typeof error?.message === 'string' ? error.message : '';
    let field = null;
    let reason = message;
    if (typeof error?.field === 'string' && error.field) {
      field = error.field;
    } else if (parseMessages && error?.code === ApiErrorCode.VALIDATION_ERROR) {
      const match = FIELD_MESSAGE.exec(message);
      if (match) [, field, reason] = match;
    }
    if (field) (fieldErrors[field] ??= []).push(reason);
    else if (message) formErrors.push(message);
  }
  return { fieldErrors, formErrors };
}

function normalizeErrors(errors) {
  if (!Array.isArray(errors)) return [];
  return errors
    .filter((e) => e && typeof e === 'object')
    .map((e) => ({ ...e, code: typeof e.code === 'string' ? e.code : null, message: typeof e.message === 'string' ? e.message : '' }));
}

export class ApiRequestError extends Error {
  /**
   * @param {object} init
   * @param {string} init.kind        One of ErrorKind.
   * @param {number|null} [init.status]
   * @param {Array<{code: string, message: string}>} [init.errors]  Backend `errors` array, as received.
   * @param {string|null} [init.requestId]  `X-Request-Id` echoed by the backend, for support/log correlation.
   * @param {unknown} [init.cause]
   */
  constructor({ kind, status = null, errors = [], requestId = null, cause } = {}) {
    const normalized = normalizeErrors(errors);
    super(normalized[0]?.message || `Request failed (${kind}${status ? ` ${status}` : ''})`, { cause });
    this.name = 'ApiRequestError';
    this.kind = kind;
    this.status = status;
    this.errors = normalized;
    this.requestId = requestId;
    // 400 carries field validation. 422 is a domain-state rule, so it stays form-level unless the backend names a field.
    const { fieldErrors, formErrors } = splitValidationErrors(normalized, {
      parseMessages: kind === ErrorKind.VALIDATION,
    });
    this.fieldErrors = fieldErrors;
    this.formErrors = formErrors;
  }

  hasCode(code) {
    return this.errors.some((e) => e.code === code);
  }

  /** ADR-029: the mutation needs a fresh step-up proof (`X-Step-Up-Token`). */
  get isStepUpRequired() {
    return this.kind === ErrorKind.FORBIDDEN && this.hasCode(ApiErrorCode.STEP_UP_REQUIRED);
  }
}

export function isApiRequestError(error) {
  return error instanceof ApiRequestError;
}

/** Network and server failures leave a write's outcome unknown: only the same request may be sent again (RULES §9). */
export function isUnknownOutcome(error) {
  return isApiRequestError(error) && (error.kind === ErrorKind.NETWORK || error.kind === ErrorKind.SERVER);
}

/** The stable `errors[].reason` code of a failure (the backend adds one to refusals the UI branches on), or null. */
export function errorReason(error) {
  return (isApiRequestError(error) ? error.errors : []).find((e) => typeof e?.reason === 'string')?.reason ?? null;
}
