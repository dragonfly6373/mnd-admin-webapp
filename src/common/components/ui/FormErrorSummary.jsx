import { useEffect, useId, useRef } from 'react';
import { ErrorKind, isApiRequestError } from '../../api/api-error.js';

// Failures that describe the user's own input; infrastructure failures belong in ErrorState instead.
const FORM_KINDS = new Set([ErrorKind.VALIDATION, ErrorKind.UNPROCESSABLE, ErrorKind.CONFLICT]);

/**
 * Error summary at the top of a form after a failed submit (Plan 6). It takes focus so screen-reader and keyboard
 * users land on it, lists form-level messages, and links each field error to its control.
 *
 * @param {object} props
 * @param {import('../../api/api-error.js').ApiRequestError | { formErrors?: string[], fieldErrors?: Record<string,string[]> } | null} props.error
 * @param {Record<string, string>} [props.fieldIds]  error path -> control id (e.g. { 'name': 'store-name' })
 * @param {Record<string, string>} [props.labels]    error path -> human field name
 */
export function FormErrorSummary({ error, fieldIds = {}, labels = {}, title = 'Fix the following, then try again' }) {
  const ref = useRef(null);
  const headingId = useId();
  const usable = error && (!isApiRequestError(error) || FORM_KINDS.has(error.kind));
  const formErrors = usable ? error.formErrors ?? [] : [];
  const fieldErrors = usable ? Object.entries(error.fieldErrors ?? {}) : [];
  const count = formErrors.length + fieldErrors.length;

  useEffect(() => {
    if (count > 0) ref.current?.focus();
  }, [error, count]);

  if (count === 0) return null;
  return (
    <section ref={ref} className="alert alert--danger stack" aria-labelledby={headingId} tabIndex={-1}>
      <h2 id={headingId} className="text-small">{title}</h2>
      <ul>
        {formErrors.map((message) => <li key={`form:${message}`}>{message}</li>)}
        {fieldErrors.map(([path, messages]) => {
          const text = `${labels[path] ?? path}: ${messages.join(' ')}`;
          const target = fieldIds[path];
          return (
            <li key={`field:${path}`}>
              {target ? (
                <a
                  href={`#${target}`}
                  onClick={(event) => {
                    const control = document.getElementById(target);
                    if (!control) return;
                    event.preventDefault();
                    control.focus();
                  }}
                >
                  {text}
                </a>
              ) : (
                text
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
