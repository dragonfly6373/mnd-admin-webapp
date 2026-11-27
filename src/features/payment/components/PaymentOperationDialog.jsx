import { useMemo, useState } from 'react';
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';
import { Alert, Button, Dialog, ErrorState, FormErrorSummary, KeyValueList, MoneyText, TextArea, TextInput, useNotify } from '@common/components/ui';
import { StepUpCancelledError } from '@features/iam';
import { useCapturePayment, useRefundPayment } from '../hooks/usePayments.js';
import { checkAmount, fromMinor, newOperationKey, providerName } from '../utils/payment-money.js';

const NOTE_LIMIT = 1000; // RefundRequest.note @Size(max = 1000)
// Rejections the backend explains itself; shown at form level with its message (RULES §9).
const FORM_KINDS = new Set([ErrorKind.VALIDATION, ErrorKind.CONFLICT, ErrorKind.UNPROCESSABLE, ErrorKind.NOT_FOUND]);
// No answer, or an unreadable one: the operation may or may not have happened.
const UNKNOWN_KINDS = new Set([ErrorKind.NETWORK, ErrorKind.SERVER]);

const COPY = {
  capture: {
    title: 'Capture payment',
    verb: 'Capture',
    pending: 'Capturing…',
    limit: 'Can still be captured',
    done: 'Payment captured',
    declined: 'Capture declined',
    declinedBody: 'The provider declined it, so nothing was charged. The attempt is listed under captures.',
    awaiting: 'The provider has not confirmed the capture yet.',
    consequence: 'This charges the customer through the payment provider. A capture cannot be undone; refund it to give money back.',
    denied: 'You cannot capture payments in this store. It needs the payment management permission.',
  },
  refund: {
    title: 'Refund payment',
    verb: 'Refund',
    pending: 'Refunding…',
    limit: 'Can still be refunded',
    done: 'Refund made',
    declined: 'Refund declined',
    declinedBody: 'The provider declined it, so nothing was refunded. The attempt is listed under refunds.',
    awaiting: 'The provider has not confirmed the refund yet.',
    consequence: 'This returns money to the customer through the payment provider and cannot be undone. You will be asked to verify it is you.',
    denied: 'You cannot refund payments in this store. It needs the payment management permission.',
  },
};

/** A rejection that is not about the amount or note: access, verification, or anything the summary cannot show. */
function OperationError({ error, summarized, denied }) {
  if (!error) return null;
  if (error.isStepUpRequired) return <Alert tone="danger">The verification was not accepted, so nothing was refunded. Try again to verify once more.</Alert>;
  if (error.kind === ErrorKind.FORBIDDEN) return <Alert tone="danger">{denied}</Alert>;
  if (summarized && FORM_KINDS.has(error.kind)) {
    return error.kind === ErrorKind.VALIDATION ? null : <p className="field-help">The payment was refreshed. Check the amounts and try again.</p>;
  }
  return <ErrorState error={error} />;
}

/**
 * Capture or refund one payment. Every attempt carries an Idempotency-Key made when the dialog opens. When the
 * outcome is unknown (no answer, a server error, or the provider still deciding), the request is frozen: the only
 * way on is to send the same request with the same key again, which the backend replays instead of moving money
 * twice. A definite outcome (succeeded or declined) closes the dialog; the next one starts a new operation.
 */
export function PaymentOperationDialog({ kind, storeId, orderId, payment, balances, onChanged, onClose }) {
  const copy = COPY[kind];
  const currency = payment.currencyCode?.toUpperCase(); // a snapshot row, maybe lower case (backend ADR-065 D5)
  const max = kind === 'capture' ? balances.capturable : balances.refundable;
  const [draft, setDraft] = useState({ amount: kind === 'capture' ? fromMinor(max, balances.digits) : '', note: '' });
  const [operationKey] = useState(() => newOperationKey(kind));
  const [sent, setSent] = useState(null); // the body of an attempt whose outcome is not known yet
  const [awaiting, setAwaiting] = useState(false);
  const [clientErrors, setClientErrors] = useState(null);
  const [cancelled, setCancelled] = useState(false);
  const capture = useCapturePayment(storeId, orderId, onChanged);
  const refund = useRefundPayment(storeId, orderId, onChanged);
  const operation = kind === 'capture' ? capture : refund;
  const { notify } = useNotify();
  const pending = operation.isPending;

  const error = isApiRequestError(operation.error) ? operation.error : null;
  const formError = error && FORM_KINDS.has(error.kind) ? error : null;
  const serverSummary = useMemo(() => formError && { formErrors: formError.formErrors.length ? formError.formErrors : [formError.message], fieldErrors: formError.fieldErrors }, [formError]);
  const frozen = sent !== null;

  const send = (body) => {
    setCancelled(false);
    operation.mutate(
      { body, operationKey },
      {
        onSuccess: (result) => {
          if (result.status === 'requires_reconciliation') {
            setSent(body);
            setAwaiting(true);
            return;
          }
          const amount = <MoneyText amount={result.amount} currency={currency} />;
          if (result.status === 'succeeded') notify({ tone: 'success', title: copy.done, body: <>{amount} · {providerName(payment.providerId)}</> });
          else notify({ tone: 'danger', title: copy.declined, body: copy.declinedBody });
          onClose();
        },
        onError: (failure) => {
          setAwaiting(false);
          if (failure instanceof StepUpCancelledError) return setCancelled(true);
          if (isApiRequestError(failure) && UNKNOWN_KINDS.has(failure.kind)) return setSent(body);
          return undefined;
        },
      },
    );
  };

  const submit = (event) => {
    event.preventDefault();
    if (frozen) return send(sent);
    const amount = checkAmount(draft.amount, { digits: balances.digits, max, currency });
    const errors = {};
    if (amount.error) errors.amount = [amount.error];
    if (draft.note.length > NOTE_LIMIT) errors.note = [`Use at most ${NOTE_LIMIT} characters.`];
    if (Object.keys(errors).length) return setClientErrors({ formErrors: [], fieldErrors: errors });
    setClientErrors(null);
    const body = { paymentId: payment.id, amount: amount.value };
    if (kind === 'refund' && draft.note.trim()) body.note = draft.note.trim();
    return send(body);
  };

  const summary = clientErrors ?? (frozen || operation.isPending ? null : serverSummary);
  const errorFor = (key) => summary?.fieldErrors[key]?.[0];
  const unknown = frozen && !awaiting && error && UNKNOWN_KINDS.has(error.kind);
  const submitLabel = awaiting ? 'Check again' : unknown ? 'Try again' : copy.verb;

  return (
    <Dialog open title={copy.title} description={`${providerName(payment.providerId)} payment ${payment.id}`} onClose={() => !pending && onClose()}>
      <form className="stack" onSubmit={submit} noValidate aria-label={copy.title}>
        <KeyValueList
          items={[
            { term: 'Payment amount', value: <MoneyText amount={payment.amount} currency={currency} /> },
            { term: copy.limit, value: <MoneyText amount={fromMinor(max, balances.digits)} currency={currency} /> },
          ]}
        />
        {!frozen && <p className="text-muted">{copy.consequence}{kind === 'refund' && payment.providerId === 'cod' && ' For cash on delivery, it records cash handed back to the customer.'}</p>}
        {awaiting && (
          <Alert tone="warning" title={copy.awaiting}>
            The amount stays reserved, so it cannot be {kind === 'capture' ? 'captured' : 'refunded'} twice. Check again asks the provider about this same request. If you close this, it stays listed as awaiting the provider.
          </Alert>
        )}
        {unknown && (
          <>
            <Alert tone="warning" title="The result is not known.">
              The request may or may not have reached the provider. Try again sends the same request, which the backend recognizes, so money never moves twice.
            </Alert>
            <ErrorState error={error} />
          </>
        )}
        <OperationError error={unknown ? null : error} summarized={Boolean(summary)} denied={copy.denied} />
        {cancelled && <Alert tone="info">Nothing was refunded: the verification was cancelled.</Alert>}
        <FormErrorSummary error={summary} fieldIds={{ amount: `${kind}-amount`, note: `${kind}-note` }} labels={{ amount: 'Amount', note: 'Note' }} />
        <fieldset className="stack fieldset--plain" disabled={pending || frozen}>
          <legend className="visually-hidden">{copy.title}</legend>
          <TextInput
            id={`${kind}-amount`}
            label={`Amount (${currency})`}
            inputMode={balances.digits ? 'decimal' : 'numeric'}
            required
            value={frozen ? sent.amount : draft.amount}
            onChange={(e) => setDraft((d) => ({ ...d, amount: e.target.value }))}
            error={errorFor('amount')}
            help={kind === 'capture' ? 'Capture less to charge only part of the authorization.' : undefined}
            data-autofocus
          />
          {kind === 'refund' && (
            <TextArea
              id="refund-note"
              label="Note"
              rows={2}
              maxLength={NOTE_LIMIT}
              value={frozen ? sent.note ?? '' : draft.note}
              onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
              error={errorFor('note')}
              help="Optional. Kept with the refund and shown to staff who can read payments."
            />
          )}
        </fieldset>
        <div className="inline">
          <Button type="submit" variant={kind === 'refund' && !frozen ? 'danger' : 'primary'} icon={kind === 'capture' ? 'cash-check' : 'cash-refund'} pending={pending} pendingLabel={copy.pending}>
            {submitLabel}
          </Button>
          <Button disabled={pending} onClick={onClose}>{frozen ? 'Close' : 'Cancel'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
