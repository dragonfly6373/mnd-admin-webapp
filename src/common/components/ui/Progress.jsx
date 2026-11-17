import { useId } from 'react';
import { Icon } from './Icon.jsx';
import { VisuallyHidden } from './VisuallyHidden.jsx';

/** Small inline busy indicator with an accessible label (role="status"). For page sections prefer LoadingState. */
export function Spinner({ label = 'Loading' }) {
  return (
    <span role="status">
      <Icon name="loading" className="mdi-spin" />
      <VisuallyHidden>{label}</VisuallyHidden>
    </span>
  );
}

/** Determinate progress (a known fraction done) on the native, labelled <progress>, with the value as text. */
export function ProgressBar({ label, value, max = 100, valueText }) {
  const id = useId();
  const percent = Math.round((Math.min(Math.max(value, 0), max) / max) * 100);
  const text = valueText ?? `${percent}%`;
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>{label}</label>
      <progress id={id} value={value} max={max} aria-valuetext={text} />
      <span className="text-small text-muted" aria-hidden="true">{text}</span>
    </div>
  );
}
