// Modal dialogs (Plan 6 phase B). Native <dialog> + showModal(): the browser makes the rest of the page inert,
// traps Tab inside and shows ::backdrop. Where showModal() is missing (jsdom), the `open` attribute is used and
// focus is still moved in and back by this component.
import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import { IconButton } from './Button.jsx';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Mounted only while `open` is true. Closing is always the parent's decision: `onClose(reason)` is called with
 * 'escape' | 'backdrop' | 'close-button' and the parent sets `open` to false (or not, e.g. while a save is pending).
 *
 * - Focus moves to `initialFocusRef`, else an element marked `data-autofocus`, else the first focusable element,
 *   else the dialog itself. On close it returns to the element that had focus before opening. (React's `autoFocus`
 *   is unreliable inside a not-yet-shown native dialog; use `data-autofocus` or `initialFocusRef`.)
 * - `title` names the dialog (aria-labelledby); `description` describes it (aria-describedby).
 * - `drawer` renders a full-height side sheet; `dismissOnBackdrop` closes on a click outside the panel.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  actions,
  initialFocusRef,
  showCloseButton = true,
  dismissOnBackdrop = false,
  drawer = false,
  className,
}) {
  if (!open) return null;
  return (
    <DialogPanel
      onClose={onClose}
      title={title}
      description={description}
      actions={actions}
      initialFocusRef={initialFocusRef}
      showCloseButton={showCloseButton}
      dismissOnBackdrop={dismissOnBackdrop}
      drawer={drawer}
      className={className}
    >
      {children}
    </DialogPanel>
  );
}

function DialogPanel({ onClose, title, description, children, actions, initialFocusRef, showCloseButton, dismissOnBackdrop, drawer, className }) {
  const ref = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  // Captured during render, before any effect moves focus into the dialog.
  const opener = useRef(typeof document !== 'undefined' ? document.activeElement : null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    // React's autoFocus calls focus() during commit and renders no attribute; keep its choice if it worked.
    const preFocused = dialog.contains(document.activeElement) ? document.activeElement : null;
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    const target =
      initialFocusRef?.current ??
      dialog.querySelector('[data-autofocus]') ??
      preFocused ??
      dialog.querySelector(FOCUSABLE) ??
      dialog;
    if (target === dialog) dialog.setAttribute('tabindex', '-1');
    target.focus();
    const returnTo = opener.current;
    return () => {
      if (typeof dialog.close === 'function' && dialog.open) dialog.close();
      if (returnTo && returnTo.isConnected && typeof returnTo.focus === 'function') returnTo.focus();
    };
    // Runs once: ref objects are stable, and re-running would pull focus back to the initial element.
  }, [initialFocusRef]);

  // Keep `onClose` fresh for the native listeners below without re-subscribing.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  return (
    <dialog
      ref={ref}
      className={['dialog', drawer && 'dialog--drawer', className].filter(Boolean).join(' ')}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      aria-modal="true"
      onCancel={(event) => {
        // Native Escape: never let the browser close it behind React's back.
        event.preventDefault();
        onCloseRef.current?.('escape');
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          onCloseRef.current?.('escape');
        }
      }}
      onClick={(event) => {
        // A click whose target is the <dialog> itself landed on the backdrop area, outside the content box.
        if (dismissOnBackdrop && event.target === ref.current) onCloseRef.current?.('backdrop');
      }}
    >
      <div className="stack">
        <div className="dialog-header">
          <h2 id={titleId}>{title}</h2>
          {showCloseButton && <IconButton icon="close" label="Close" onClick={() => onCloseRef.current?.('close-button')} />}
        </div>
        {description && <p id={descriptionId} className="text-muted">{description}</p>}
        {children}
        {actions && <div className="inline">{actions}</div>}
      </div>
    </dialog>
  );
}

/** Full-height side sheet; closes on a backdrop click by default. */
export function Drawer(props) {
  return <Dialog dismissOnBackdrop {...props} drawer />;
}
