import { useState } from 'react';
import { Alert, Button, Dialog, TextInput, useNotify } from '@common/components/ui';
import { useBookingTransition } from '../hooks/useBooking.js';
import { describeTransitionFailure, isUnknownOutcome } from '../utils/booking-copy.js';
import { ACTIONS, newIdempotencyKey, REASON_CODE } from '../utils/transition.js';
import { formatInZone } from '../utils/time-zone.js';

const STALE = new Set(['conflict', 'not-found']);

/**
 * Confirms one booking move (TASK-027, backend E17-T06). One `Idempotency-Key` per opening: an unknown outcome keeps
 * the dialog open with the same key and body, so "Send again" changes nothing twice. A 404 or 409 means the screen is
 * stale (or the time window is closed): the dialog closes and says why; the roster is already refreshed.
 */
export function TransitionDialog({ storeId, booking, action, resource, onClose }) {
  const copy = ACTIONS[action];
  const [key] = useState(newIdempotencyKey);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState(null);
  const transition = useBookingTransition(storeId);
  const { notify } = useNotify();
  const unknown = isUnknownOutcome(transition.error);
  const locked = transition.isPending || unknown;
  const failure = transition.error && !STALE.has(transition.error.kind) ? transition.error : null;

  const submit = (event) => {
    event.preventDefault();
    if (action === 'cancel' && !REASON_CODE.test(reason.trim())) {
      setReasonError('Enter a reason code of up to 64 letters, digits, "_", "." or "-".');
      return;
    }
    setReasonError(null);
    transition.mutate(
      { instanceId: booking.instanceId, action, reasonCode: action === 'cancel' ? reason.trim() : undefined, idempotencyKey: key },
      {
        onSuccess: (result) => {
          notify({ tone: 'success', title: `${copy.label}: done`, body: [result.replayed ? 'This request had already been applied.' : null, result.refundNote].filter(Boolean).join(' ') || undefined });
          onClose();
        },
        onError: (error) => {
          if (STALE.has(error?.kind)) {
            notify({ tone: 'warning', title: 'Booking not changed', body: describeTransitionFailure(error) });
            onClose();
          }
        },
      },
    );
  };

  return (
    <Dialog
      open
      title={copy.title}
      onClose={() => !transition.isPending && onClose()}
      actions={
        <>
          <Button type="submit" form="booking-transition-form" variant={action === 'cancel' ? 'danger' : 'primary'} pending={transition.isPending} pendingLabel="Sending…">
            {unknown ? 'Send again' : copy.confirm}
          </Button>
          <Button disabled={transition.isPending} onClick={onClose}>Close</Button>
        </>
      }
    >
      <form id="booking-transition-form" className="stack" onSubmit={submit} noValidate>
        <p>{copy.body}</p>
        <p className="text-small text-muted">
          {`${resource?.name ?? 'Resource'} · ${formatInZone(booking.startsAt, resource?.timeZone)} · ${booking.quantity} ${booking.quantity === 1 ? 'place' : 'places'}`}
        </p>
        {action === 'cancel' && (
          <TextInput id="booking-cancel-reason" label="Reason code" required maxLength={64} value={reason} onChange={(e) => setReason(e.target.value)} disabled={locked} error={reasonError ?? transition.error?.fieldErrors?.reasonCode?.[0]} help="A short code such as customer_request. No free text: the code is kept with the booking." />
        )}
        {failure && (
          <Alert tone={unknown ? 'warning' : 'danger'} live="assertive" title={unknown ? 'No answer from the server.' : undefined}>
            {unknown ? 'The change may or may not have been made. Send it again: the server applies it only once.' : describeTransitionFailure(failure)}
          </Alert>
        )}
      </form>
    </Dialog>
  );
}
