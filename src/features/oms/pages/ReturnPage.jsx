import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { PageActions, usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { Alert, Button, Card, ConfirmDialog, DataTable, DateText, EmptyState, ErrorState, KeyValueList, LinkButton, LoadingState, MoneyText, QuantityText, StatusBadge, useNotify } from '@common/components/ui';
import { AccessDeniedPage } from '@features/iam';
import { RequireStore } from '@features/storeconfig';
import { ReturnFailure, ReturnInspectionForm } from '../components/ReturnInspectionForm.jsx';
import { ReturnShipments } from '../components/ReturnShipments.jsx';
import { useCachedOrder } from '../hooks/useOrders.js';
import { useReturn, useReturnAccess, useReturnAction } from '../hooks/useReturns.js';
import { CANCEL_CONSEQUENCE, describeReturnStale, mayCancelReturn, mayInspectReturn, RETURN_STATUS } from '../utils/return-copy.js';

const none = <span className="text-muted">None</span>;
const code = (value) => (value ? <code className="text-mono">{value}</code> : none);
const date = (value) => (value ? <DateText value={value} dateStyle="medium" timeStyle="short" /> : none);
const STALE = new Set(['conflict', 'not-found']);

function CancelDialog({ storeId, ret, onClose }) {
  const { notify } = useNotify();
  const mutation = useReturnAction(storeId, ret);
  return (
    <ConfirmDialog
      open
      title="Cancel this return?"
      confirmLabel="Cancel return"
      pendingLabel="Canceling…"
      cancelLabel="Keep return"
      pending={mutation.isPending}
      onCancel={onClose}
      onConfirm={() =>
        mutation.mutate(
          { action: 'cancel' },
          {
            onSuccess: () => {
              notify({ tone: 'success', title: 'Return canceled', body: ret.id });
              onClose();
            },
            onError: (error) => {
              if (STALE.has(error?.kind)) {
                notify({ tone: 'warning', title: 'Return not changed', body: describeReturnStale(error) });
                onClose();
              }
            },
          },
        )
      }
    >
      <div className="stack">
        <p>{CANCEL_CONSEQUENCE}</p>
        <ReturnFailure error={mutation.error} />
      </div>
    </ConfirmDialog>
  );
}

function Detail({ storeId, returnId }) {
  const query = useReturn(storeId, returnId);
  const { canManage, canReadOrders } = useReturnAccess();
  const [canceling, setCanceling] = useState(false);
  const data = query.data;
  // Line titles come from the order only if this session already read it (no new, audited, read).
  const order = useCachedOrder(storeId, data?.orderId ?? '');
  usePageTitle(data ? `Return ${data.displayId ? `#${data.displayId}` : data.id}` : null);

  if (!data) {
    if (query.isPending) return <LoadingState label="Loading the return…" />;
    if (query.error?.kind === 'forbidden') return <AccessDeniedPage />;
    if (query.error?.kind === 'not-found') {
      return (
        <EmptyState title="Return not found" actions={<LinkButton to="/returns">Back to returns</LinkButton>}>
          <p className="text-muted">It may belong to another store, or the link may be wrong.</p>
        </EmptyState>
      );
    }
    return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  }

  const titleOf = (item) => order?.items?.find((l) => l.lineItemId === item.lineItemId)?.title ?? `Order line ${item.lineItemId}`;
  const inspectable = mayInspectReturn(data);
  const cancelable = mayCancelReturn(data);

  return (
    <>
      {canManage && cancelable && (
        <PageActions>
          <Button onClick={() => setCanceling(true)}>Cancel return</Button>
        </PageActions>
      )}
      {!canManage && (inspectable || cancelable) && (
        <Alert tone="info" title="Inspecting and canceling need another permission.">
          They need <code className="text-mono">order.manage</code> in this store.
        </Alert>
      )}
      <div className="content-grid">
        <Card title="Return">
          <KeyValueList
            items={[
              { term: 'Status', value: <StatusBadge status={data.status} map={RETURN_STATUS} /> },
              { term: 'Order', value: canReadOrders ? <Link to={`/orders/${encodeURIComponent(data.orderId)}`}>{data.displayId ? `#${data.displayId}` : code(data.orderId)}</Link> : code(data.orderId) },
              { term: 'Refunded so far', value: <MoneyText amount={data.refundAmount ?? 0} currency="VND" /> },
              { term: 'Requested', value: date(data.requestedAt) },
              { term: 'Fully received', value: date(data.receivedAt) },
              { term: 'Return ID', value: code(data.id) },
            ]}
          />
        </Card>
      </div>
      <Card title="Items">
        <DataTable
          caption="Items in this return"
          columns={[
            { id: 'item', header: 'Item', rowHeader: true, cell: (i) => titleOf(i) },
            { id: 'quantity', header: 'Requested', align: 'end', cell: (i) => <QuantityText value={i.quantity} /> },
            { id: 'received', header: 'Received', align: 'end', cell: (i) => <QuantityText value={i.receivedQuantity} /> },
            { id: 'damaged', header: 'Damaged', align: 'end', cell: (i) => <QuantityText value={i.damagedQuantity} /> },
            { id: 'reason', header: 'Reason', cell: (i) => code(i.reasonId) },
          ]}
          rows={data.items ?? []}
          getRowLabel={(i) => `return line ${i.id}`}
        />
      </Card>
      {canManage && inspectable && (
        <Card title="Inspect">
          {/* Remounts when the stored totals change, so the stored values stay the minimum of each field. */}
          <ReturnInspectionForm key={JSON.stringify(data.items.map((i) => [i.receivedQuantity, i.damagedQuantity]))} storeId={storeId} ret={data} titleOf={titleOf} />
        </Card>
      )}
      <ReturnShipments storeId={storeId} ret={data} canManage={canManage} />
      {canceling && <CancelDialog storeId={storeId} ret={data} onClose={() => setCanceling(false)} />}
    </>
  );
}

/** /returns/:id: one return with its inspection form and cancel (TASK-038). */
export function ReturnPage() {
  const { id } = useParams();
  return <RequireStore>{(storeId) => <Detail key={`${storeId}:${id}`} storeId={storeId} returnId={id} />}</RequireStore>;
}

export default ReturnPage;
