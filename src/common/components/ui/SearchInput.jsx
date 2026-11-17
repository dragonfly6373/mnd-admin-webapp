import { useEffect, useRef, useState } from 'react';
import { IconButton } from './Button.jsx';
import { Field } from './Field.jsx';

/**
 * Debounced search field (Plan 6). Typing updates the input immediately and calls `onChange(text)` after `delay` ms
 * of quiet; the clear button and Escape clear it at once. A new `value` from outside (e.g. back navigation that
 * changed the URL) replaces the text.
 */
export function SearchInput({ label, value = '', onChange, delay = 300, placeholder, help }) {
  const [text, setText] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    // Adopt an external change during render (React's "storing information from previous renders" pattern).
    setLastValue(value);
    setText(value);
  }
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    if (text === value) return undefined;
    const timer = setTimeout(() => onChangeRef.current?.(text), delay);
    return () => clearTimeout(timer);
  }, [text, value, delay]);

  const clear = () => {
    setText('');
    if (value !== '') onChangeRef.current?.('');
  };

  return (
    <Field label={label} help={help}>
      {(control) => (
        <div className="input-with-action">
          <input
            {...control}
            type="search"
            className="field-control"
            value={text}
            placeholder={placeholder}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && text) {
                event.preventDefault();
                clear();
              }
            }}
          />
          {text && <IconButton icon="close" label={`Clear ${label.toLowerCase()}`} onClick={clear} />}
        </div>
      )}
    </Field>
  );
}
