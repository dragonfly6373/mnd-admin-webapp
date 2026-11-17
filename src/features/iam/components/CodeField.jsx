import { Field } from '@common/components/ui/Field.jsx';

/**
 * One-time-code input on the shared Field widget: numeric keypad, OS autofill for SMS codes, trimmed value.
 * `invalid` marks it invalid when the step's error is shown separately (AuthFailure) rather than under the field.
 */
export function CodeField({ label, help, value, onChange, invalid, disabled, autoFocus, pattern = '[0-9]{6}', autoComplete = 'one-time-code', inputMode = 'numeric', maxLength = 6 }) {
  return (
    <Field label={label} help={help}>
      {(control) => (
        <input
          {...control}
          className="field-control text-mono"
          name="code"
          inputMode={inputMode}
          autoComplete={autoComplete}
          pattern={pattern}
          maxLength={maxLength}
          required
          value={value}
          onChange={(event) => onChange(event.target.value.trim())}
          aria-invalid={invalid ? true : undefined}
          disabled={disabled}
          autoFocus={autoFocus}
        />
      )}
    </Field>
  );
}
