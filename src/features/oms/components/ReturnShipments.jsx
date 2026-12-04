import { useState } from 'react';
import { isUnknownOutcome } from '@common/api/api-error.js';
import { Alert, Button, Card, DataTable, DateText, EmptyState, ErrorState, LoadingState, Select, TextArea, TextInput, useNotify } from '@common/components/ui';
import { useRecordShipment, useReturnShipments } from '../hooks/useReturns.js';
import { checkShipment, describeReturnRefusal, describeReturnStale, isReplaySafeShipment, mayRecordShipment, ReturnStatus, SHIPMENT_LIMITS, SHIPMENT_METHOD_LABEL, SHIPMENT_METHODS } from '../utils/return-copy.js';

const STALE = new Set(['conflict', 'not-found']);
const blank = { method: 'BUYER_DROP_OFF', carrierName: '', trackingCode: '', shippedAt: '', note: '' };
const none = <span className="text-muted">None</span>;

function ShipmentForm({ storeId, ret, shipments, reload }) {
  const { notify } = useNotify();
  const mutation = useRecordShipment(storeId, ret);
  const [values, setValues] = useState(blank);
  const [errors, setErrors] = useState({});
  const [sent, setSent] = useState(null); // the body of the attempt whose outcome is unknown
  const unknown = isUnknownOutcome(mutation.error);
  const set = (field) => (event) => setValues((v) => ({ ...v, [field]: event.target.value }));
  const serverErrors = mutation.error?.kind === 'validation' ? mutation.error.fieldErrors ?? {} : {};
  const fieldError = (field) => errors[field] ?? serverErrors[field]?.[0];

  const send = (body) =>
    mutation.mutate(body, {
      onSuccess: (saved) => {
        const already = shipments.some((s) => s.id === saved?.id);
        notify(already ? { tone: 'info', title: 'Already recorded', body: 'This tracking code was recorded before; nothing new was added.' } : { tone: 'success', title: 'Shipment recorded', body: SHIPMENT_METHOD_LABEL[saved?.method] ?? '' });
        setValues(blank);
        setSent(null);
      },
      onError: (error) => {
        if (STALE.has(error?.kind)) notify({ tone: 'warning', title: 'Shipment not recorded', body: describeReturnStale(error) });
      },
    });

  const submit = (event) => {
    event.preventDefault();
    if (unknown && sent) {
      if (isReplaySafeShipment(sent)) send(sent);
      else reload().then(() => { mutation.reset(); setSent(null); }); // read the list again, then offer the same values again
      return;
    }
    const checked = checkShipment(values);
    setErrors(checked.errors);
    if (!checked.body) return;
    setSent(checked.body);
    send(checked.body);
  };

  const lockedWithoutCode = unknown && sent && !isReplaySafeShipment(sent);
  return (
    <form className="stack" onSubmit={submit} noValidate aria-label="Record return shipment">
      {unknown && (
        <Alert tone="danger" live="assertive" title="No answer from the server.">
          {lockedWithoutCode
            ? 'The shipment may or may not have been recorded. Without a tracking code, recording it again could add it twice: reload the list above first, then continue.'
            : 'The shipment may or may not have been recorded. Send it again: the same tracking code is recorded only once.'}
        </Alert>
      )}
      {mutation.error && !unknown && !STALE.has(mutation.error.kind) && mutation.error.kind !== 'validation' && (mutation.error.kind === 'forbidden' ? (
        <Alert tone="danger" live="assertive">You cannot record shipments in this store. It needs <code className="text-mono">order.manage</code>.</Alert>
      ) : <ErrorState error={mutation.error} />)}
      {mutation.error?.kind === 'validation' && <Alert tone="danger" live="assertive">{describeReturnRefusal(mutation.error)}</Alert>}
      <fieldset className="stack fieldset--plain" disabled={mutation.isPending || unknown}>
        <Select label="Method" value={values.method} onChange={set('method')} options={SHIPMENT_METHODS} error={fieldError('method')} />
        <div className="inline">
          <TextInput label="Carrier" value={values.carrierName} onChange={set('carrierName')} maxLength={SHIPMENT_LIMITS.carrierName + 20} error={fieldError('carrierName')} help="Optional." />
          <TextInput label="Tracking code" value={values.trackingCode} onChange={set('trackingCode')} error={fieldError('trackingCode')} help="Optional. The same code is recorded once; without one, a repeat adds another shipment." />
        </div>
        <TextInput label="Shipped at" type="datetime-local" value={values.shippedAt} onChange={set('shippedAt')} error={fieldError('shippedAt')} help="Optional. Your local time." />
        <TextArea label="Note" rows={2} value={values.note} onChange={set('note')} error={fieldError('note')} help={`Optional, up to ${SHIPMENT_LIMITS.note} characters.`} />
      </fieldset>
      <div className="inline">
        <Button type="submit" variant="primary" disabled={mutation.isPending}>
          {mutation.isPending ? 'Recording…' : lockedWithoutCode ? 'Reload the list' : unknown ? 'Send again' : 'Record shipment'}
        </Button>
      </div>
    </form>
  );
}

/**
 * The shipments of a return and, for `order.manage` on an open return, the form to record one (TASK-041). Server-confirmed;
 * the list is the backend's.
 */
export function ReturnShipments({ storeId, ret, canManage }) {
  const query = useReturnShipments(storeId, ret.id);
  const shipments = query.data ?? [];
  const open = mayRecordShipment(ret);
  return (
    <Card title="Shipments">
      <div className="stack">
        {query.isPending && <LoadingState label="Loading the shipments…" />}
        {query.error && <ErrorState error={query.error} onRetry={() => query.refetch()} />}
        {query.data && shipments.length === 0 && <EmptyState title="No shipment recorded yet"><p className="text-muted">Staff record how the buyer sends the goods back.</p></EmptyState>}
        {shipments.length > 0 && (
          <DataTable
            caption="Shipments of this return"
            columns={[
              { id: 'method', header: 'Method', rowHeader: true, cell: (s) => SHIPMENT_METHOD_LABEL[s.method] ?? s.method },
              { id: 'carrier', header: 'Carrier', cell: (s) => s.carrierName || none },
              { id: 'tracking', header: 'Tracking code', cell: (s) => (s.trackingCode ? <code className="text-mono">{s.trackingCode}</code> : none) },
              { id: 'shipped', header: 'Shipped', cell: (s) => (s.shippedAt ? <DateText value={s.shippedAt} dateStyle="medium" timeStyle="short" /> : none) },
              { id: 'recorded', header: 'Recorded', cell: (s) => <DateText value={s.recordedAt} dateStyle="medium" timeStyle="short" /> },
              { id: 'note', header: 'Note', cell: (s) => s.note || none },
            ]}
            rows={shipments}
            getRowLabel={(s) => `shipment ${s.id}`}
          />
        )}
        {!open && <p className="text-muted">{ret.status === ReturnStatus.CANCELED ? 'This return was canceled, so no shipment can be recorded.' : 'This return was fully received, so no shipment can be recorded.'}</p>}
        {open && !canManage && (
          <Alert tone="info" title="Recording a shipment needs another permission.">
            It needs <code className="text-mono">order.manage</code> in this store.
          </Alert>
        )}
        {open && canManage && query.data && <ShipmentForm storeId={storeId} ret={ret} shipments={shipments} reload={query.refetch} />}
      </div>
    </Card>
  );
}
