import { useState } from 'react';
import { isApiRequestError } from '@common/api/api-error.js';
import { Alert, Button, Card, ConfirmDialog, DateText, TextInput, useNotify } from '@common/components/ui';
import { useAddBlackout, useRemoveBlackout } from '../hooks/useBooking.js';
import { describeBookingFailure, isUnknownOutcome } from '../utils/booking-copy.js';
import { REASON_MAX, toBlackoutBody, validateBlackout } from '../utils/schedule-form.js';

const EMPTY = { startsAt: '', endsAt: '', reason: '' };

/**
 * Closed periods of one resource (TASK-027, backend E17-T02). The backend has no read for blackouts
 * (ADMIN-REQ-2026-12-02-booking-schedule-reads), so this card lists only those added in this visit, which can be
 * removed. Adding is not replay-safe: after an unknown outcome the form locks and asks for a check of the slots first.
 */
export function BlackoutsCard({ storeId, resource, canEdit }) {
  const [draft, setDraft] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [added, setAdded] = useState([]);
  const [removing, setRemoving] = useState(null);
  const add = useAddBlackout(storeId, resource.id);
  const remove = useRemoveBlackout(storeId, resource.id);
  const { notify } = useNotify();
  const unknown = isUnknownOutcome(add.error);
  const addError = isApiRequestError(add.error) ? add.error : null;
  const errorFor = (key) => errors[key] ?? addError?.fieldErrors?.[key]?.[0];
  const set = (key) => (event) => setDraft((d) => ({ ...d, [key]: event.target.value }));

  const submit = (event) => {
    event.preventDefault();
    const found = validateBlackout(draft);
    setErrors(found);
    if (Object.keys(found).length) return;
    add.mutate(toBlackoutBody(draft), {
      onSuccess: (saved) => {
        setAdded((list) => [...list, saved]);
        setDraft(EMPTY);
        notify({ tone: 'success', title: 'Closure added', body: `${saved.slotsClosed} slots closed, ${saved.slotsRemoved} removed.` });
      },
    });
  };
  const confirmRemove = () => {
    remove.mutate(removing.id, {
      onSuccess: () => {
        setAdded((list) => list.filter((b) => b.id !== removing.id));
        setRemoving(null);
        notify({ tone: 'success', title: 'Closure removed' });
      },
      onError: (error) => {
        if (error?.kind === 'not-found') setAdded((list) => list.filter((b) => b.id !== removing.id));
        setRemoving(null);
        notify({ tone: 'warning', title: 'Closure not removed', body: describeBookingFailure(error) });
      },
    });
  };

  return (
    <Card title="Closed periods">
      <div className="stack">
        <p className="text-muted">A closure stops slots that overlap it from being booked. Slots with bookings are closed, not deleted. Closures saved earlier are not listed because the server has no read for them; they still apply.</p>
        {addError && !addError.fieldErrors?.startsAt && !addError.fieldErrors?.endsAt && (
          <Alert tone={unknown ? 'warning' : 'danger'} live="assertive" title={unknown ? 'No answer from the server.' : undefined}>
            {unknown ? 'The closure may or may not have been added. Check the slot list before adding it again.' : describeBookingFailure(addError)}
          </Alert>
        )}
        {canEdit ? (
          <form className="stack" onSubmit={submit} noValidate aria-label="Add a closed period">
            <fieldset className="fieldset--plain form-grid" disabled={add.isPending || unknown}>
              <TextInput id="blackout-start" type="datetime-local" label="From" required value={draft.startsAt} onChange={set('startsAt')} error={errorFor('startsAt')} help="Your browser's local time." />
              <TextInput id="blackout-end" type="datetime-local" label="Until" required value={draft.endsAt} onChange={set('endsAt')} error={errorFor('endsAt')} />
              <TextInput id="blackout-reason" label="Reason (optional)" maxLength={REASON_MAX} value={draft.reason} onChange={set('reason')} error={errorFor('reason')} />
            </fieldset>
            <div className="form-actions">
              <Button type="submit" icon="plus" pending={add.isPending} pendingLabel="Adding…" disabled={unknown}>Add closure</Button>
            </div>
          </form>
        ) : (
          <p className="text-small text-muted">Changing closures needs the booking manage permission.</p>
        )}
        {added.length > 0 && (
          <ul className="stack" aria-label="Closures added in this visit">
            {added.map((b) => (
              <li key={b.id}>
                <DateText value={b.startsAt} dateStyle="medium" timeStyle="short" /> – <DateText value={b.endsAt} dateStyle="medium" timeStyle="short" />
                {b.reason && <span className="text-muted">{` · ${b.reason}`}</span>}{' '}
                {canEdit && <Button onClick={() => setRemoving(b)} aria-label={`Remove closure starting ${b.startsAt}`}>Remove</Button>}
              </li>
            ))}
          </ul>
        )}
      </div>
      <ConfirmDialog open={Boolean(removing)} title="Remove this closure?" tone="primary" confirmLabel="Remove closure" pendingLabel="Removing…" pending={remove.isPending} onConfirm={confirmRemove} onCancel={() => setRemoving(null)}>
        <p>Slots the closure closed or removed are generated again where the weekly schedule allows.</p>
      </ConfirmDialog>
    </Card>
  );
}
