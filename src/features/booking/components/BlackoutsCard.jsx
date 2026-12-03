import { useState } from 'react';
import { isApiRequestError } from '@common/api/api-error.js';
import { Alert, Button, Card, ConfirmDialog, DateText, ErrorState, LoadingState, TextInput, useNotify } from '@common/components/ui';
import { useAddBlackout, useRemoveBlackout, useSchedule } from '../hooks/useBooking.js';
import { describeBookingFailure, isUnknownOutcome } from '../utils/booking-copy.js';
import { REASON_MAX, toBlackoutBody, validateBlackout } from '../utils/schedule-form.js';

const EMPTY = { startsAt: '', endsAt: '', reason: '' };

/**
 * Closed periods of one resource (TASK-027, backend E17-T02 and E17-T15). The list is the read of closures that end after
 * now (`GET …/schedule`); past closures are not listed. Adding is not replay-safe: after an unknown outcome the form locks
 * and asks for a check of the list first.
 */
export function BlackoutsCard({ storeId, resource, canEdit }) {
  const [draft, setDraft] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const schedule = useSchedule(storeId, resource.id);
  const closures = schedule.data?.blackouts ?? [];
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
        setDraft(EMPTY);
        notify({ tone: 'success', title: 'Closure added', body: `${saved.slotsClosed} slots closed, ${saved.slotsRemoved} removed.` });
      },
    });
  };
  const confirmRemove = () => {
    remove.mutate(removing.id, {
      onSuccess: () => {
        setRemoving(null);
        notify({ tone: 'success', title: 'Closure removed' });
      },
      onError: (error) => {
        setRemoving(null);
        notify({ tone: 'warning', title: 'Closure not removed', body: describeBookingFailure(error) });
      },
    });
  };

  return (
    <Card title="Closed periods">
      <div className="stack">
        <p className="text-muted">A closure stops slots that overlap it from being booked. Slots with bookings are closed, not deleted. Closures that have already ended are not listed.</p>
        {addError && !addError.fieldErrors?.startsAt && !addError.fieldErrors?.endsAt && (
          <Alert tone={unknown ? 'warning' : 'danger'} live="assertive" title={unknown ? 'No answer from the server.' : undefined}>
            {unknown ? 'The closure may or may not have been added. Check the list below before adding it again.' : describeBookingFailure(addError)}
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
        {schedule.isPending && <LoadingState label="Loading the closed periods…" />}
        {schedule.error && <ErrorState error={schedule.error} onRetry={() => schedule.refetch()} />}
        {schedule.data && closures.length === 0 && <p className="text-muted">No closed periods ahead.</p>}
        {closures.length > 0 && (
          <ul className="stack" aria-label="Closed periods ahead">
            {closures.map((b) => (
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
