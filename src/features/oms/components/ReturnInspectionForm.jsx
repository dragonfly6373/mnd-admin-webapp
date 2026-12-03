import { useState } from 'react';
import { isUnknownOutcome } from '@common/api/api-error.js';
import { Alert, Button, ConfirmDialog, ErrorState, TextInput, useNotify } from '@common/components/ui';
import { useReturnAction } from '../hooks/useReturns.js';
import { checkInspection, describeReturnRefusal, describeReturnStale, initialInspection, INSPECT_CONSEQUENCE, newlyAccepted } from '../utils/return-copy.js';

const STALE = new Set(['conflict', 'not-found']);

/** A failure shown above the form; stale ones are toasted by the caller and refresh the screen. */
export function ReturnFailure({ error }) {
  if (!error || STALE.has(error.kind)) return null;
  if (isUnknownOutcome(error)) {
    return (
      <Alert tone="danger" live="assertive" title="No answer from the server.">
        The change may or may not have been made. Send it again: repeating the same totals changes nothing.
      </Alert>
    );
  }
  if (error.kind === 'forbidden') {
    return (
      <Alert tone="danger" live="assertive">
        You cannot do this in this store. It needs <code className="text-mono">order.manage</code>.
      </Alert>
    );
  }
  if (error.kind === 'validation') return <Alert tone="danger" live="assertive">{describeReturnRefusal(error)}</Alert>;
  return <ErrorState error={error} />;
}

/**
 * Received and damaged units per line, as cumulative totals: the stored values are the minimum. Server-confirmed: the
 * form is replaced by the backend's answer, nothing is shown as done before it.
 */
export function ReturnInspectionForm({ storeId, ret, titleOf }) {
  const { notify } = useNotify();
  const mutation = useReturnAction(storeId, ret);
  const [values, setValues] = useState(() => initialInspection(ret.items));
  const [errors, setErrors] = useState({});
  const [pending, setPending] = useState(null); // the checked lines waiting for the confirmation
  const unknown = isUnknownOutcome(mutation.error);

  const set = (id, field, text) => setValues((v) => ({ ...v, [id]: { ...v[id], [field]: text } }));

  const review = (event) => {
    event.preventDefault();
    const checked = checkInspection(ret.items, values);
    setErrors(checked.errors);
    if (Object.keys(checked.errors).length === 0) setPending(checked.lines);
  };

  const send = () =>
    mutation.mutate(
      { action: 'inspect', lines: pending },
      {
        onSuccess: () => {
          notify({ tone: 'success', title: 'Inspection recorded', body: ret.id });
          setPending(null);
        },
        onError: (error) => {
          if (STALE.has(error?.kind)) {
            notify({ tone: 'warning', title: 'Return not changed', body: describeReturnStale(error) });
            setPending(null);
          }
        },
      },
    );

  const accepted = pending ? newlyAccepted(ret.items, pending) : 0;
  return (
    <form className="stack" onSubmit={review} noValidate aria-label="Inspect return">
      {!pending && <ReturnFailure error={mutation.error} />}
      {ret.items.map((item) => (
        <fieldset key={item.id} className="stack stack--tight">
          <legend>{titleOf(item)}</legend>
          <div className="inline">
            <TextInput
              label="Received"
              inputMode="numeric"
              value={values[item.id]?.received ?? ''}
              onChange={(e) => set(item.id, 'received', e.target.value)}
              error={errors[item.id]?.received}
              help={`Of ${item.quantity} requested. Recorded: ${item.receivedQuantity}.`}
            />
            <TextInput
              label="Damaged"
              inputMode="numeric"
              value={values[item.id]?.damaged ?? ''}
              onChange={(e) => set(item.id, 'damaged', e.target.value)}
              error={errors[item.id]?.damaged}
              help={`Of those received. Recorded: ${item.damagedQuantity}.`}
            />
          </div>
        </fieldset>
      ))}
      <div className="inline">
        <Button type="submit" variant="primary">Review inspection</Button>
      </div>
      {pending && (
        <ConfirmDialog
          open
          tone="primary"
          title="Record this inspection?"
          confirmLabel={unknown ? 'Send again' : 'Record inspection'}
          pendingLabel="Recording…"
          pending={mutation.isPending}
          onCancel={() => setPending(null)}
          onConfirm={send}
        >
          <div className="stack">
            <p>{INSPECT_CONSEQUENCE}</p>
            <p>
              {accepted === 0 ? 'No new undamaged unit is accepted by these totals.' : `${accepted} newly accepted undamaged ${accepted === 1 ? 'unit' : 'units'} will be refunded and restocked.`}
            </p>
            <ReturnFailure error={mutation.error} />
          </div>
        </ConfirmDialog>
      )}
    </form>
  );
}
