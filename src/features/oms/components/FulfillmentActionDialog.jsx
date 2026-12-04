import { useState } from 'react';
import { errorReason, isUnknownOutcome } from '@common/api/api-error.js';
import { Alert, Button, ConfirmDialog, Dialog, ErrorState, TextArea, useNotify } from '@common/components/ui';
import { useFulfillmentAction } from '../hooks/useFulfillments.js';
import { capturesCod, checkReason, COD_NOTE, codeFor, FULFILLMENT_ACTIONS, REASON_MAX } from '../utils/fulfillment-copy.js';

// A 404 or 409 means the screen is out of date: the hook has refreshed it, so close and say what happened.
const STALE = new Set(['conflict', 'not-found']);

/** Stable 409 reasons of the Warehouse area (backend ADR-102): our wording, never the message text. */
const STALE_REASON_COPY = {
  staleFulfillmentVersion: 'Someone else changed this fulfillment while you had it open. Nothing was changed. The newer state is shown now; check it before you act again.',
  pickIncomplete: 'Not every item is picked yet. Finish picking, then pack.',
};

/** Our wording for a stale-screen failure; a 409 carries the backend's reason ("must be packed before it can ship"). */
export function describeStale(error) {
  if (error?.kind === 'not-found') return 'This fulfillment is no longer in this store. The list has been refreshed.';
  const copy = STALE_REASON_COPY[errorReason(error)];
  if (copy) return copy;
  return `${error?.message || 'The fulfillment changed in the meantime.'} The fulfillment has been refreshed.`;
}

function useOutcome(copy, fulfillment, onClose) {
  const { notify } = useNotify();
  return {
    onSuccess: () => {
      notify({ tone: 'success', title: copy.done, body: fulfillment.id });
      onClose();
    },
    onError: (error) => {
      if (STALE.has(error?.kind)) {
        notify({ tone: 'warning', title: 'Fulfillment not changed', body: describeStale(error) });
        onClose();
      }
    },
  };
}

/** A failure that keeps the dialog open: no answer (send again), missing access, or anything else. */
function Failure({ error, code }) {
  if (!error || STALE.has(error.kind)) return null;
  if (isUnknownOutcome(error)) {
    return (
      <Alert tone="danger" live="assertive" title="No answer from the server.">
        The change may or may not have been made. Send it again: the server applies it only once.
      </Alert>
    );
  }
  if (error.kind === 'forbidden') {
    return (
      <Alert tone="danger" live="assertive">
        You cannot do this in this store. It needs <code className="text-mono">{code}</code>.
      </Alert>
    );
  }
  if (error.kind === 'validation') return null; // shown at the field
  return <ErrorState error={error} />;
}

function TransitionDialog({ storeId, fulfillment, action, version, onClose }) {
  const copy = FULFILLMENT_ACTIONS[action];
  const mutation = useFulfillmentAction(storeId, fulfillment);
  const outcome = useOutcome(copy, fulfillment, onClose);
  const unknown = isUnknownOutcome(mutation.error);
  return (
    <ConfirmDialog
      open
      tone={copy.tone ?? 'primary'}
      title={copy.title}
      confirmLabel={unknown ? 'Send again' : copy.label}
      pendingLabel={copy.pending}
      pending={mutation.isPending}
      cancelLabel={action === 'cancel' ? 'Keep fulfillment' : 'Cancel'}
      onCancel={onClose}
      onConfirm={() => mutation.mutate({ action, version }, outcome)}
    >
      <div className="stack">
        <p>{copy.consequence}</p>
        {capturesCod(action, fulfillment) && <p>{COD_NOTE}</p>}
        <p className="text-small text-muted">Fulfillment <code className="text-mono">{fulfillment.id}</code></p>
        <Failure error={mutation.error} code={codeFor(action, fulfillment)} />
      </div>
    </ConfirmDialog>
  );
}

function ClearHoldDialog({ storeId, fulfillment, onClose }) {
  const copy = FULFILLMENT_ACTIONS.clear;
  const [reason, setReason] = useState('');
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(null); // the reason of an attempt whose outcome is unknown
  const mutation = useFulfillmentAction(storeId, fulfillment);
  const outcome = useOutcome(copy, fulfillment, onClose);
  // Retrying an unknown outcome must send the same reason: lock the field until there is a definite answer.
  const locked = mutation.isPending || sent !== null;

  const submit = (event) => {
    event.preventDefault();
    const checked = sent !== null ? { reason: sent } : checkReason(reason);
    setError(checked.error ?? null);
    if (!checked.reason) return;
    mutation.mutate(
      { action: 'clear', reason: checked.reason },
      {
        onSuccess: outcome.onSuccess,
        onError: (failure) => {
          setSent(isUnknownOutcome(failure) ? checked.reason : null);
          outcome.onError(failure);
        },
      },
    );
  };

  return (
    <Dialog open title={copy.title} description={copy.consequence} onClose={() => !mutation.isPending && onClose()}>
      <form className="stack" onSubmit={submit} noValidate>
        <p className="text-small text-muted">Fulfillment <code className="text-mono">{fulfillment.id}</code></p>
        <Failure error={mutation.error} code={codeFor('clear', fulfillment)} />
        <TextArea
          label="Reason"
          required
          maxLength={REASON_MAX}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          error={error ?? mutation.error?.fieldErrors?.reason?.[0]}
          help={`What you checked before releasing the hold. ${reason.length} / ${REASON_MAX}`}
          readOnly={locked}
          data-autofocus
        />
        <div className="inline">
          <Button type="submit" variant="primary" icon={copy.icon} pending={mutation.isPending} pendingLabel={copy.pending}>
            {sent !== null ? 'Send again' : copy.label}
          </Button>
          <Button disabled={mutation.isPending} onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Dialog>
  );
}

/**
 * The dialog for one action on a fulfillment: 'pack' | 'ship' | 'deliver' | 'handoff' | 'cancel' | 'clear'. `version`
 * (the Warehouse area only): the version the person saw, sent as `If-Match`; a stale one closes the dialog and says so.
 */
export function FulfillmentActionDialog({ storeId, fulfillment, action, version, onClose }) {
  if (action === 'clear') return <ClearHoldDialog storeId={storeId} fulfillment={fulfillment} onClose={onClose} />;
  return <TransitionDialog storeId={storeId} fulfillment={fulfillment} action={action} version={version} onClose={onClose} />;
}
