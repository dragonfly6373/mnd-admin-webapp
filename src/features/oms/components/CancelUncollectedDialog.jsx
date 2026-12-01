import { useState } from 'react';
import { isUnknownOutcome } from '@common/api/api-error.js';
import { Alert, Button, Dialog, ErrorState, TextArea, useNotify } from '@common/components/ui';
import { useCancelUncollected } from '../hooks/useOrders.js';
import { CANCEL_REASON_MAX, checkCancelReason, Codes, orderLabel } from '../utils/order-copy.js';

// A 404 or 409 means the page is out of date: the hook has refreshed it, so close and say what happened.
const STALE = new Set(['conflict', 'not-found']);

/** Our wording for a stale-page failure; a 409 carries the backend's reason ("payment is no longer uncollected"). */
export function describeCancelStale(error) {
  if (error?.kind === 'not-found') return 'This order is no longer in this store.';
  return `${error?.message || 'The order changed in the meantime.'} The order has been refreshed.`;
}

/** A failure that keeps the dialog open: no answer (send again), missing access, or anything else. */
function Failure({ error }) {
  if (!error || STALE.has(error.kind) || error.kind === 'validation') return null; // validation shows at the field
  if (isUnknownOutcome(error)) {
    return (
      <Alert tone="danger" live="assertive" title="No answer from the server.">
        The order may or may not have been canceled. Send it again: a canceled order is not canceled twice.
      </Alert>
    );
  }
  if (error.kind === 'forbidden') {
    return (
      <Alert tone="danger" live="assertive">
        You cannot cancel orders in this store. It needs <code className="text-mono">{Codes.ORDER_MANAGE}</code>.
      </Alert>
    );
  }
  return <ErrorState error={error} />;
}

/**
 * Cancel an order whose cash-on-delivery or direct-transfer payment will not be collected (backend E08-T15). The
 * backend has no idempotency key here but returns a canceled order as it is, so after no answer the reason is locked
 * and only "Send again" with the same body is offered (RULES §9).
 */
export function CancelUncollectedDialog({ storeId, order, onClose }) {
  const { notify } = useNotify();
  const [reason, setReason] = useState('');
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(undefined); // the reason of an attempt whose outcome is unknown
  const mutation = useCancelUncollected(storeId, order.id);
  const locked = mutation.isPending || sent !== undefined;
  const label = orderLabel(order);

  const submit = (event) => {
    event.preventDefault();
    const checked = sent !== undefined ? { reason: sent } : checkCancelReason(reason);
    setError(checked.error ?? null);
    if (checked.error) return;
    mutation.mutate(
      { reason: checked.reason },
      {
        onSuccess: () => {
          notify({ tone: 'success', title: 'Order canceled', body: `Order ${label}` });
          onClose();
        },
        onError: (failure) => {
          setSent(isUnknownOutcome(failure) ? checked.reason : undefined);
          if (STALE.has(failure?.kind)) {
            notify({ tone: 'warning', title: 'Order not canceled', body: describeCancelStale(failure) });
            onClose();
          }
        },
      },
    );
  };

  return (
    <Dialog
      open
      title="Cancel this uncollected order?"
      description="Use this when a cash-on-delivery or direct-transfer payment will not be collected."
      onClose={() => !mutation.isPending && onClose()}
    >
      <form className="stack" onSubmit={submit} noValidate>
        <p>
          It cancels the order and any fulfillments that have not shipped, releases the reserved stock, and cancels the payment request. It cannot be undone.
        </p>
        <p>It works only while the payment is uncollected and nothing has shipped or been handed over.</p>
        <p className="text-small text-muted">Order <code className="text-mono">{label}</code></p>
        <Failure error={mutation.error} />
        <TextArea
          label="Reason (optional)"
          maxLength={CANCEL_REASON_MAX}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          error={error ?? mutation.error?.fieldErrors?.reason?.[0]}
          help={`Kept as an internal note in the change history. ${reason.length} / ${CANCEL_REASON_MAX}`}
          readOnly={locked}
          data-autofocus
        />
        <div className="inline">
          <Button type="submit" variant="danger" icon="close" pending={mutation.isPending} pendingLabel="Canceling…">
            {sent !== undefined ? 'Send again' : 'Cancel order'}
          </Button>
          <Button disabled={mutation.isPending} onClick={onClose}>Keep order</Button>
        </div>
      </form>
    </Dialog>
  );
}
