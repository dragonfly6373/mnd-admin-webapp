import { useId } from 'react';
import { VisuallyHidden } from './VisuallyHidden.jsx';

/**
 * Date range on two native date inputs (Plan 6). Values are 'YYYY-MM-DD' strings ('' when empty).
 * Each input limits the other (min/max), and a start after the end is reported as an error, never silently swapped.
 */
export function DateRangeField({ legend, from = '', to = '', onChange, error, fromLabel = 'From', toLabel = 'To' }) {
  const id = useId();
  const outOfOrder = Boolean(from && to && from > to);
  const message = error ?? (outOfOrder ? 'The start date must be on or before the end date.' : null);
  const errorId = message ? `${id}-error` : undefined;
  return (
    <fieldset className="stack" aria-describedby={errorId} aria-invalid={message ? true : undefined}>
      <legend>{legend}</legend>
      <div className="inline">
        <div className="field">
          <label className="field-label" htmlFor={`${id}-from`}>{fromLabel}</label>
          <input id={`${id}-from`} type="date" className="field-control" value={from} max={to || undefined} aria-invalid={outOfOrder || undefined} onChange={(e) => onChange({ from: e.target.value, to })} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-to`}>{toLabel}</label>
          <input id={`${id}-to`} type="date" className="field-control" value={to} min={from || undefined} aria-invalid={outOfOrder || undefined} onChange={(e) => onChange({ from, to: e.target.value })} />
        </div>
      </div>
      {message && (
        <p id={errorId} className="field-error">
          <VisuallyHidden>Error: </VisuallyHidden>
          {message}
        </p>
      )}
    </fieldset>
  );
}
