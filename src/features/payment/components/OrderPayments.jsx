import { useState } from 'react';
import { Alert, Button, Card, ConfirmDialog, DataTable, DateText, EmptyState, KeyValueList, MoneyText, StatusBadge, Badge, useNotify } from '@common/components/ui';
import { ErrorKind } from '@common/api/api-error.js';
import { useConfirmTransferReceived, usePaymentAccess, useReconcileOperation } from '../hooks/usePayments.js';
import { awaitsTransfer, isDirectTransfer, TRANSFER_STATUS, balancesOf, COD_STATUS, COLLECTION_STATUS, confirmOutcome, fromMinor, isAwaitingProvider, OPERATION_STATUS, paymentState, providerName, reconcileOutcome, SESSION_STATUS } from '../utils/payment-money.js';
import { PaymentOperationDialog } from './PaymentOperationDialog.jsx';

const none = <span className="text-muted">None</span>;
const code = (value) => (value ? <code className="text-mono">{value}</code> : none);
const date = (value) => (value ? <DateText value={value} dateStyle="medium" timeStyle="short" /> : none);
/** Toast for a failed reconcile call, by status (never by message text). The payments were refreshed either way. */
function reconcileFailure(error) {
  if (error?.kind === ErrorKind.FORBIDDEN) return { tone: 'danger', title: 'Not allowed', body: 'Checking with the provider needs the payment management permission in this store.' };
  if (error?.kind === ErrorKind.NOT_FOUND) return { tone: 'warning', title: 'Not found in this store', body: 'The payment or the attempt is no longer here. The payments were refreshed.' };
  if (error?.kind === ErrorKind.CONFLICT) return { tone: 'warning', title: 'Could not be checked', body: `${error.message || 'The attempt cannot be checked in its current state.'} The payments were refreshed.` };
  return { tone: 'danger', title: 'No answer from the server', body: 'The attempt may or may not have been settled. Check again: asking is safe.' };
}

/** Toast for a failed confirm call, by status (never by message text). The payments were refreshed either way. */
function confirmFailure(error) {
  if (error?.kind === ErrorKind.FORBIDDEN) return { tone: 'danger', title: 'Not allowed', body: 'Confirming a transfer needs the payment management permission in this store.' };
  if (error?.kind === ErrorKind.NOT_FOUND) return { tone: 'warning', title: 'Not found in this store', body: 'The payment collection is no longer here. The payments were refreshed.' };
  if (error?.kind === ErrorKind.CONFLICT) return { tone: 'warning', title: 'Cannot be confirmed now', body: `${error.message || 'The transfer is not awaiting confirmation.'} The payments were refreshed.` };
  return { tone: 'danger', title: 'No answer from the server', body: 'The transfer may or may not have been recorded. Look at the payments below, then confirm again if needed: asking is safe.' };
}

const awaitingProvider = (rows) => rows.some((row) => row.status === 'requires_reconciliation');

/** One payment: its balances, what can still be done with it, and every capture and refund attempt. */
function PaymentCard({ payment, number, canManage, onOperate, onReconcile, reconciling }) {
  // Payment rows are snapshots that backend ADR-065 D5 does not rewrite: older ones may be lower case.
  const currency = payment.currencyCode?.toUpperCase();
  const balances = balancesOf(payment);
  const money = (amount) => <MoneyText amount={amount} currency={currency} />;
  const minor = (value) => money(fromMinor(value, balances.digits));
  const state = paymentState(payment, balances);
  const cod = payment.providerId === 'cod';
  const direct = payment.providerId === 'vietqr_direct';
  // A COD payment is captured by the carrier's delivery event, never by staff (CodGatewayAdapter needs its data).
  // A direct bank transfer is recorded by confirming it arrived (TASK-048), never by a manual capture.
  const canCapture = canManage && !cod && !direct && balances.capturable > 0n;
  const canRefund = canManage && balances.refundable > 0n;
  const label = `Payment ${number} · ${providerName(payment.providerId)}`;
  // Only an attempt the provider has not answered can be asked about; the call is safe to repeat.
  const reconcileItems = (kind, row) =>
    isAwaitingProvider(row)
      ? [{ id: 'reconcile', label: 'Check with the provider', icon: 'refresh', disabled: reconciling, onSelect: () => onReconcile(kind, payment.id, row.id) }]
      : [];

  return (
    <Card
      title={label}
      level={3}
      actions={
        <>
          <Badge tone={state.tone}>{state.label}</Badge>
          {canCapture && <Button icon="cash-check" aria-label={`Capture payment ${number}`} onClick={() => onOperate('capture', payment.id)}>Capture</Button>}
          {canRefund && <Button icon="cash-refund" aria-label={`Refund payment ${number}`} onClick={() => onOperate('refund', payment.id)}>Refund</Button>}
        </>
      }
    >
      <KeyValueList
        items={[
          { term: 'Amount', value: money(payment.amount) },
          { term: 'Captured', value: minor(balances.captured) },
          { term: 'Can still be captured', value: cod && balances.capturable > 0n ? <>{minor(balances.capturable)} <span className="text-small text-muted">on delivery</span></> : minor(balances.capturable) },
          { term: 'Can still be refunded', value: minor(balances.refundable) },
          { term: 'Created', value: date(payment.createdAt) },
          ...(payment.capturedAt ? [{ term: 'Fully captured', value: date(payment.capturedAt) }] : []),
          ...(payment.canceledAt ? [{ term: 'Canceled', value: date(payment.canceledAt) }] : []),
          { term: 'Payment ID', value: code(payment.id) },
        ]}
      />
      {(awaitingProvider(payment.captures) || awaitingProvider(payment.refunds)) && (
        <Alert tone="warning" title="Waiting for the provider.">
          An attempt below has no answer from the provider yet. Its amount stays reserved, so it cannot be repeated by mistake.
        </Alert>
      )}
      <DataTable
        caption={`Captures of payment ${number}`}
        columns={[
          { id: 'at', header: 'When', rowHeader: true, cell: (c) => date(c.createdAt) },
          { id: 'amount', header: 'Amount', align: 'end', cell: (c) => money(c.amount) },
          { id: 'status', header: 'Result', cell: (c) => <StatusBadge status={c.status} map={OPERATION_STATUS} /> },
          { id: 'by', header: 'By', cell: (c) => code(c.createdBy) },
          { id: 'id', header: 'Capture ID', cell: (c) => code(c.id) },
        ]}
        rows={payment.captures}
        getRowLabel={(c) => `capture ${c.id}`}
        rowActions={canManage ? (c) => reconcileItems('capture', c) : undefined}
        empty={<p className="text-muted">{cod ? 'Nothing captured yet. Cash on delivery is captured when the carrier reports the delivery.' : 'Nothing captured yet.'}</p>}
      />
      <DataTable
        caption={`Refunds of payment ${number}`}
        columns={[
          { id: 'at', header: 'When', rowHeader: true, cell: (r) => date(r.createdAt) },
          { id: 'amount', header: 'Amount', align: 'end', cell: (r) => money(r.amount) },
          { id: 'status', header: 'Result', cell: (r) => <StatusBadge status={r.status} map={OPERATION_STATUS} /> },
          { id: 'reason', header: 'Reason', cell: (r) => (r.reasonCode ? code(r.reasonCode) : none) },
          { id: 'note', header: 'Note', cell: (r) => r.note || none },
          { id: 'by', header: 'By', cell: (r) => code(r.createdBy) },
        ]}
        rows={payment.refunds}
        getRowLabel={(r) => `refund ${r.id}`}
        rowActions={canManage ? (r) => reconcileItems('refund', r) : undefined}
        empty={<p className="text-muted">Nothing refunded.</p>}
      />
    </Card>
  );
}

function CollectionCard({ collection, title, numberOf, canManage, onOperate, onReconcile, reconciling, onConfirm }) {
  const currency = collection.currencyCode?.toUpperCase();
  const money = (amount) => (amount === null || amount === undefined ? none : <MoneyText amount={amount} currency={currency} />);
  return (
    <Card
      title={title}
      actions={
        <>
          <StatusBadge status={collection.status} map={COLLECTION_STATUS} />
          {canManage && awaitsTransfer(collection) && (
            <Button icon="cash-check" aria-label={`Confirm transfer received for ${title.toLowerCase()}`} onClick={() => onConfirm(collection.id)}>Confirm transfer received</Button>
          )}
        </>
      }
    >
      {awaitsTransfer(collection) && (
        <Alert tone="info" title="Waiting for the bank transfer.">
          The buyer pays this order by bank transfer. Confirm only after the money is in your account: confirming records the payment as received.
        </Alert>
      )}
      <KeyValueList
        items={[
          { term: 'Amount due', value: money(collection.amount) },
          { term: 'Authorized', value: money(collection.authorizedAmount) },
          { term: 'Captured', value: money(collection.capturedAmount) },
          { term: 'Refunded', value: money(collection.refundedAmount) },
          ...(collection.codStatus ? [{ term: isDirectTransfer(collection) ? 'Bank transfer' : 'Cash on delivery', value: <StatusBadge status={collection.codStatus} map={isDirectTransfer(collection) ? TRANSFER_STATUS : COD_STATUS} /> }] : []),
          { term: 'Providers', value: collection.providerIds.length ? collection.providerIds.map(providerName).join(', ') : none },
          { term: 'Created', value: date(collection.createdAt) },
          { term: 'Collection ID', value: code(collection.id) },
        ]}
      />
      <DataTable
        caption={`Payment sessions of ${title.toLowerCase()}`}
        columns={[
          { id: 'provider', header: 'Provider', rowHeader: true, cell: (s) => providerName(s.providerId) || none },
          { id: 'amount', header: 'Amount', align: 'end', cell: (s) => money(s.amount) },
          { id: 'status', header: 'Status', cell: (s) => <StatusBadge status={s.status} map={SESSION_STATUS} /> },
          { id: 'authorized', header: 'Authorized', cell: (s) => date(s.authorizedAt) },
          { id: 'payment', header: 'Payment ID', cell: (s) => code(s.paymentId) },
        ]}
        rows={collection.sessions}
        getRowLabel={(s) => `session ${s.id}`}
        empty={<p className="text-muted">The customer has not started paying.</p>}
      />
      {collection.payments.length ? (
        collection.payments.map((payment) => <PaymentCard key={payment.id} payment={payment} number={numberOf(payment.id)} canManage={canManage} onOperate={onOperate} onReconcile={onReconcile} reconciling={reconciling} />)
      ) : (
        <p className="text-muted">No payment has been authorized in this collection.</p>
      )}
    </Card>
  );
}

/**
 * An order's payments as the payment module records them now (TASK-012, backend E07-T12), with capture and refund
 * for `payment.manage` holders (E07-T11). `payments` is the answer of `useOrderPayments`; `onChanged` runs after
 * every capture or refund attempt, so the order page can refresh OMS's reconciled view.
 */
export function OrderPayments({ storeId, orderId, payments, onChanged }) {
  const { canManage } = usePaymentAccess();
  const { notify } = useNotify();
  const reconcile = useReconcileOperation(storeId, orderId, onChanged);
  const confirm = useConfirmTransferReceived(storeId, orderId, onChanged);
  const [confirming, setConfirming] = useState(null);
  const [operation, setOperation] = useState(null);
  const { collections } = payments;
  const ids = collections.flatMap((c) => c.payments.map((p) => p.id));
  const numberOf = (paymentId) => ids.indexOf(paymentId) + 1;
  const onOperate = (kind, paymentId) => setOperation({ kind, paymentId });
  const onReconcile = (kind, paymentId, operationId) =>
    reconcile.mutate(
      { kind, paymentId, operationId },
      {
        onSuccess: (saved) => notify(reconcileOutcome(kind, saved?.status)),
        onError: (error) => notify(reconcileFailure(error)),
      },
    );
  // Server-confirmed: the dialog closes on the answer; a replay is told by its capture already being on screen.
  const onConfirmTransfer = () => {
    const collection = collections.find((c) => c.id === confirming);
    const known = new Set((collection?.payments ?? []).flatMap((p) => p.captures.map((c) => c.id)));
    confirm.mutate(confirming, {
      onSuccess: (saved) => notify(confirmOutcome(saved?.status, known.has(saved?.id))),
      onError: (error) => notify(confirmFailure(error)),
      onSettled: () => setConfirming(null),
    });
  };
  // The dialog follows the latest read, so a refresh after a rejected attempt updates its limits.
  const operated = operation && collections.flatMap((c) => c.payments).find((p) => p.id === operation.paymentId);

  return (
    <>
      <p className="field-help">
        These are the payment records as they stand now. The payment status on the order summary is order management's reconciled view and can lag behind them.
        {!canManage && ' Capturing and refunding need the payment management permission in this store.'}
      </p>
      {collections.length ? (
        collections.map((collection, index) => (
          <CollectionCard
            key={collection.id}
            collection={collection}
            title={collections.length > 1 ? `Payment collection ${index + 1}` : 'Payment collection'}
            numberOf={numberOf}
            canManage={canManage}
            onOperate={onOperate}
            onReconcile={onReconcile}
            reconciling={reconcile.isPending}
            onConfirm={setConfirming}
          />
        ))
      ) : (
        <EmptyState title="No payments yet">
          <p className="text-muted">Nothing has been paid or authorized for this order in this store.</p>
        </EmptyState>
      )}
      <ConfirmDialog
        open={Boolean(confirming)}
        title="Confirm transfer received"
        confirmLabel="Confirm transfer received"
        pendingLabel="Confirming…"
        tone="primary"
        pending={confirm.isPending}
        onConfirm={onConfirmTransfer}
        onCancel={() => setConfirming(null)}
      >
        <p>Confirm only if the money is already in your bank account.</p>
        <p>This records the payment as received and lets the order go ahead. A wrong confirmation releases goods that were not paid for, and it cannot be undone here.</p>
      </ConfirmDialog>
      {operated && (
        <PaymentOperationDialog
          key={`${operation.kind}:${operated.id}`}
          kind={operation.kind}
          storeId={storeId}
          orderId={orderId}
          payment={operated}
          balances={balancesOf(operated)}
          onChanged={onChanged}
          onClose={() => setOperation(null)}
        />
      )}
    </>
  );
}
