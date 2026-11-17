import { useEffect, useId, useRef, useState } from 'react';
import { Alert } from '@common/components/ui/Alert.jsx';
import { Button } from '@common/components/ui/Button.jsx';
import { useSession } from '../hooks/session-context.js';

const timeFormat = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });

/**
 * Header account menu (a disclosure, not an ARIA menu): session end time, phone-verification notice, sign out.
 * Closes on Escape (focus returns to the button) and on a click outside. There is no profile endpoint yet
 * (GET /iam/me is requested), so no name or email is shown.
 */
export function AccountMenu() {
  const { expiresAt, phoneVerificationRequired, actions } = useSession();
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

  return (
    <div className="inline">
      {phoneVerificationRequired && <span className="badge badge--warning">Phone not verified</span>}
      <div
        ref={rootRef}
        className="disclosure"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            event.stopPropagation();
            setOpen(false);
            buttonRef.current?.focus();
          }
        }}
      >
        <Button ref={buttonRef} icon="account-circle" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
          Account
        </Button>
        <div id={panelId} className="disclosure-panel stack" hidden={!open}>
          <p className="text-small text-muted">Signed in</p>
          {expiresAt && (
            <p className="text-small">
              Your session ends at <time dateTime={expiresAt}>{timeFormat.format(new Date(expiresAt))}</time>. You will need to sign in again then.
            </p>
          )}
          {phoneVerificationRequired && (
            <Alert tone="warning" className="text-small">
              Your account phone is not verified. Until it is, new-device checks and phone verification codes are not available.
            </Alert>
          )}
          <Button
            icon="logout"
            onClick={() => {
              setOpen(false);
              actions.logout();
            }}
          >
            Sign out
          </Button>
        </div>
      </div>
    </div>
  );
}
