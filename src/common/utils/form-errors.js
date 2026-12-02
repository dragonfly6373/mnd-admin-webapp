import { ErrorKind } from '../api/api-error.js';

/** Error kinds a form shows inline (summary and fields); anything else is an `ErrorState`. */
export const FORM_ERROR_KINDS = new Set([ErrorKind.VALIDATION, ErrorKind.UNPROCESSABLE, ErrorKind.CONFLICT]);

/** Backend field errors re-keyed by form field (`mapPath('images[2]')` -> 'images'). */
export function mapFieldErrors(error, mapPath = (path) => path.split(/[[.]/)[0]) {
  const result = {};
  for (const [path, messages] of Object.entries(error?.fieldErrors ?? {})) (result[mapPath(path)] ??= []).push(...messages);
  return result;
}

/** A client-side `{ field: message }` map in the error summary's shape, or null when there are none. */
export function toSummary(errors) {
  const entries = Object.entries(errors);
  return entries.length ? { formErrors: [], fieldErrors: Object.fromEntries(entries.map(([k, v]) => [k, [v]])) } : null;
}
