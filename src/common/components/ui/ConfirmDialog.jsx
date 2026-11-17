import { useRef } from 'react';
import { Button } from './Button.jsx';
import { Dialog } from './Dialog.jsx';

/**
 * Confirmation before a consequential action (Plan 6). Name the action in `confirmLabel` ("Cancel order", not "OK")
 * and state the consequence in `children`. Focus starts on the safe choice (Cancel), per the APG alertdialog
 * guidance for destructive actions. While `pending`, the dialog cannot be dismissed.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  pendingLabel,
  cancelLabel = 'Cancel',
  tone = 'danger',
  pending = false,
  onConfirm,
  onCancel,
}) {
  const cancelRef = useRef(null);
  const close = () => {
    if (!pending) onCancel?.();
  };
  return (
    <Dialog
      open={open}
      onClose={close}
      title={title}
      initialFocusRef={cancelRef}
      showCloseButton={false}
      actions={
        <>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} pending={pending} pendingLabel={pendingLabel} onClick={onConfirm}>
            {confirmLabel}
          </Button>
          <Button ref={cancelRef} disabled={pending} onClick={close}>{cancelLabel}</Button>
        </>
      }
    >
      {typeof children === 'string' ? <p>{children}</p> : children}
    </Dialog>
  );
}
