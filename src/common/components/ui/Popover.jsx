import { useEffect, useId, useRef, useState } from 'react';
import { Button } from './Button.jsx';

/**
 * Disclosure popover (Plan 6): a button toggles a panel (aria-expanded / aria-controls). Not an ARIA menu:
 * the panel holds ordinary content and controls in Tab order.
 * - Escape closes it and returns focus to the button; a pointer press outside closes it.
 * - `children` may be a function `({ close }) => …` so an action inside can close the panel; `close({ returnFocus: true })`
 *   also moves focus back to the button.
 * - `buttonProps` go to the trigger Button (variant, icon, aria-label, …); `label` is its text.
 */
export function Popover({ label, buttonProps, children, className }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  // `close({ returnFocus: true })` after an action inside the panel, so focus does not drop to the page. Focus moves
  // in an effect: `close` is handed to children during render, so it must not touch the ref itself.
  const [focusRequest, setFocusRequest] = useState(0);
  useEffect(() => {
    if (focusRequest) buttonRef.current?.focus();
  }, [focusRequest]);

  const close = ({ returnFocus = false } = {}) => {
    setOpen(false);
    if (returnFocus) setFocusRequest((n) => n + 1);
  };

  return (
    <div
      ref={rootRef}
      className={['disclosure', className].filter(Boolean).join(' ')}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation();
          setOpen(false);
          buttonRef.current?.focus();
        }
      }}
    >
      <Button ref={buttonRef} aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)} {...buttonProps}>
        {label}
      </Button>
      <div id={panelId} className="disclosure-panel stack" hidden={!open}>
        {typeof children === 'function' ? children({ close }) : children}
      </div>
    </div>
  );
}
