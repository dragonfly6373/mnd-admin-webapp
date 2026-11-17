import { useId } from 'react';

/** A one-time-code input: numeric keypad, OS autofill for SMS codes, label and help text. */
export function CodeField({ label, help, value, onChange, invalid, disabled, autoFocus, pattern = '[0-9]{6}', autoComplete = 'one-time-code', inputMode = 'numeric', maxLength = 6 }) {
  const id = useId();
  const helpId = `${id}-help`;
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>{label}</label>
      <input
        id={id}
        className="field-control text-mono"
        name="code"
        inputMode={inputMode}
        autoComplete={autoComplete}
        pattern={pattern}
        maxLength={maxLength}
        required
        value={value}
        onChange={(event) => onChange(event.target.value.trim())}
        aria-invalid={invalid ? 'true' : undefined}
        aria-describedby={help ? helpId : undefined}
        disabled={disabled}
        autoFocus={autoFocus}
      />
      {help && <p id={helpId} className="field-help">{help}</p>}
    </div>
  );
}
