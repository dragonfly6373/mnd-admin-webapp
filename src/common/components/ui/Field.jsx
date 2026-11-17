// Form fields (Plan 6). Native controls; Field wires label, help and error so every control gets an accessible
// name, a description and an invalid state the same way.
import { useId } from 'react';
import { VisuallyHidden } from './VisuallyHidden.jsx';

const errorText = (error) => (Array.isArray(error) ? error.join(' ') : error);
const joinIds = (...ids) => ids.filter(Boolean).join(' ') || undefined;

function RequiredMark() {
  return (
    <>
      {/* The separating space is a plain text node: some name calculations drop leading spaces inside spans. */}
      {' '}
      <span aria-hidden="true">*</span>
      <VisuallyHidden> (required)</VisuallyHidden>
    </>
  );
}

function Messages({ helpId, help, errorId, error }) {
  return (
    <>
      {help && <p id={helpId} className="field-help">{help}</p>}
      {error && (
        <p id={errorId} className="field-error">
          <VisuallyHidden>Error: </VisuallyHidden>
          {errorText(error)}
        </p>
      )}
    </>
  );
}

/**
 * Label + control + help + error. `children(control)` renders the control with the props it must spread:
 * { id, required, 'aria-invalid', 'aria-describedby' }. `error` may be a string or string[] (ApiRequestError.fieldErrors).
 */
export function Field({ label, help, error, required = false, id: idProp, className, children }) {
  const generated = useId();
  const id = idProp ?? generated;
  const helpId = help ? `${id}-help` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const control = {
    id,
    required: required || undefined,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': joinIds(errorId, helpId),
  };
  return (
    <div className={['field', className].filter(Boolean).join(' ')}>
      <label className="field-label" htmlFor={id}>
        {label}
        {required && <RequiredMark />}
      </label>
      {children(control)}
      <Messages helpId={helpId} help={help} errorId={errorId} error={error} />
    </div>
  );
}

export function TextInput({ label, help, error, required, id, className, type = 'text', ref, ...inputProps }) {
  return (
    <Field label={label} help={help} error={error} required={required} id={id}>
      {(control) => <input ref={ref} type={type} className={['field-control', className].filter(Boolean).join(' ')} {...inputProps} {...control} />}
    </Field>
  );
}

export function TextArea({ label, help, error, required, id, className, ref, ...textareaProps }) {
  return (
    <Field label={label} help={help} error={error} required={required} id={id}>
      {(control) => <textarea ref={ref} className={['field-control', className].filter(Boolean).join(' ')} {...textareaProps} {...control} />}
    </Field>
  );
}

/** Native select. Pass `options` ([{ value, label, disabled? }]) or <option> children. */
export function Select({ label, help, error, required, id, options, className, children, ref, ...selectProps }) {
  return (
    <Field label={label} help={help} error={error} required={required} id={id}>
      {(control) => (
        <select ref={ref} className={['field-control', className].filter(Boolean).join(' ')} {...selectProps} {...control}>
          {options
            ? options.map((o) => (
                <option key={o.value} value={o.value} disabled={o.disabled}>
                  {o.label}
                </option>
              ))
            : children}
        </select>
      )}
    </Field>
  );
}

/** Checkbox with its label beside it. `switch` renders the on/off switch semantics (role="switch"). */
export function Checkbox({ label, help, error, id: idProp, switch: isSwitch = false, ref, ...inputProps }) {
  const generated = useId();
  const id = idProp ?? generated;
  const helpId = help ? `${id}-help` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="field">
      <label className="choice">
        <input
          ref={ref}
          id={id}
          type="checkbox"
          role={isSwitch ? 'switch' : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={joinIds(errorId, helpId)}
          {...inputProps}
        />
        {label}
      </label>
      <Messages helpId={helpId} help={help} errorId={errorId} error={error} />
    </div>
  );
}

/** On/off setting. The label states what "on" means ("Accept orders"). */
export function Switch(props) {
  return <Checkbox {...props} switch />;
}

/**
 * Radio buttons in a fieldset. `options`: [{ value, label, disabled? }].
 * Controlled with `value` + `onChange(value, event)`, or uncontrolled with `defaultValue`.
 */
export function RadioGroup({ legend, name, options, value, defaultValue, onChange, help, error, required = false, disabled }) {
  const generated = useId();
  const groupName = name ?? generated;
  const helpId = help ? `${generated}-help` : undefined;
  const errorId = error ? `${generated}-error` : undefined;
  return (
    <fieldset className="stack" aria-describedby={joinIds(errorId, helpId)} aria-invalid={error ? true : undefined} disabled={disabled}>
      <legend>
        {legend}
        {required && <RequiredMark />}
      </legend>
      {options.map((o) => (
        <label key={o.value} className="choice">
          <input
            type="radio"
            name={groupName}
            value={o.value}
            disabled={o.disabled}
            required={required || undefined}
            {...(value !== undefined
              ? { checked: value === o.value, onChange: (e) => onChange?.(o.value, e) }
              : { defaultChecked: defaultValue === o.value, onChange: onChange && ((e) => onChange(o.value, e)) })}
          />
          {o.label}
        </label>
      ))}
      <Messages helpId={helpId} help={help} errorId={errorId} error={error} />
    </fieldset>
  );
}
