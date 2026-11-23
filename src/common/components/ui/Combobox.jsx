import { useId, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';
import { VisuallyHidden } from './VisuallyHidden.jsx';

const contains = (text, query) => text.toLowerCase().includes(query.trim().toLowerCase());

/**
 * Combobox with list autocomplete, WAI-ARIA APG pattern (Plan 6): category, tag or customer pickers.
 * - Typing filters `options` (or, with `onInputChange` + `filter={false}`, the parent supplies matches, e.g. from a
 *   query) and opens the listbox. ArrowDown/ArrowUp open and move (wrapping), Alt+ArrowDown opens without moving,
 *   Enter selects the active option, Escape closes the list (or clears the text when already closed).
 * - Focus stays in the input; the active option is aria-activedescendant. On blur the text returns to the selected
 *   option's label, so the field never shows a value that is not selected.
 * `options`: [{ value, label }]. `value` / `onChange(value)` hold the selection (null = none).
 * `autoFocus` marks the input `data-autofocus`, so a Dialog focuses it first (React's autoFocus is unreliable there).
 */
export function Combobox({
  label,
  options,
  value = null,
  onChange,
  onInputChange,
  filter = true,
  loading = false,
  placeholder,
  help,
  error,
  emptyText = 'No matches',
  autoFocus = false,
}) {
  const id = useId();
  const listboxId = `${id}-listbox`;
  const helpId = help ? `${id}-help` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const selected = options.find((o) => o.value === value) ?? null;
  const [text, setText] = useState(selected?.label ?? '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [lastSelectedLabel, setLastSelectedLabel] = useState(selected?.label ?? '');
  if ((selected?.label ?? '') !== lastSelectedLabel) {
    // The selection changed from outside: show its label.
    setLastSelectedLabel(selected?.label ?? '');
    setText(selected?.label ?? '');
  }
  const inputRef = useRef(null);

  const visible = useMemo(
    () => (filter && text && text !== selected?.label ? options.filter((o) => contains(o.label, text)) : options),
    [filter, options, text, selected],
  );

  const choose = (option) => {
    onChange?.(option.value);
    setText(option.label);
    setLastSelectedLabel(option.label);
    setOpen(false);
    setActive(-1);
  };

  const move = (delta) => {
    if (visible.length === 0) return;
    setOpen(true);
    setActive((current) => (current < 0 ? (delta > 0 ? 0 : visible.length - 1) : (current + delta + visible.length) % visible.length));
  };

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (event.altKey) setOpen(true);
      else move(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      move(-1);
    } else if (event.key === 'Enter') {
      if (open && active >= 0 && visible[active]) {
        event.preventDefault();
        choose(visible[active]);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      if (open) {
        setOpen(false);
        setActive(-1);
      } else {
        setText('');
        onChange?.(null);
        onInputChange?.('');
      }
    }
  };

  const activeId = open && active >= 0 && visible[active] ? `${id}-option-${active}` : undefined;
  const status = loading ? 'Loading…' : `${visible.length} ${visible.length === 1 ? 'result' : 'results'}`;

  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>{label}</label>
      <div className="combobox">
        <input
          ref={inputRef}
          id={id}
          className="field-control"
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-activedescendant={activeId}
          aria-invalid={error ? true : undefined}
          aria-describedby={[errorId, helpId].filter(Boolean).join(' ') || undefined}
          autoComplete="off"
          data-autofocus={autoFocus || undefined}
          placeholder={placeholder}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setOpen(true);
            setActive(-1);
            onInputChange?.(event.target.value);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => {
            setOpen(false);
            setActive(-1);
            setText(selected?.label ?? '');
          }}
        />
        <ul id={listboxId} role="listbox" aria-label={label} className="listbox" hidden={!open}>
          {loading ? (
            <li className="option option--empty" aria-disabled="true">Loading…</li>
          ) : visible.length === 0 ? (
            <li className="option option--empty" aria-disabled="true">{emptyText}</li>
          ) : (
            visible.map((option, index) => (
              <li
                key={option.value}
                id={`${id}-option-${index}`}
                role="option"
                aria-selected={option.value === value}
                className={['option', index === active && 'option--active'].filter(Boolean).join(' ')}
                // mousedown, not click: it fires before the input's blur would close the list.
                onMouseDown={(event) => {
                  event.preventDefault();
                  choose(option);
                }}
              >
                {option.label}
                {option.value === value && <Icon name="check" />}
              </li>
            ))
          )}
        </ul>
        <VisuallyHidden role="status">{open ? status : ''}</VisuallyHidden>
      </div>
      {help && <p id={helpId} className="field-help">{help}</p>}
      {error && <p id={errorId} className="field-error"><VisuallyHidden>Error: </VisuallyHidden>{error}</p>}
    </div>
  );
}
