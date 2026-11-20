import { Card, DataTable, DateText, EmptyState, KeyValueList, MoneyText, StatusBadge } from '@common/components/ui';
import { OrderQueryState, OrderRoute, OrderTabs } from '../components/OrderShell.jsx';
import { useOrder, useOrderChanges } from '../hooks/useOrders.js';
import { CHANGE_STATUS, currencyOf } from '../utils/order-copy.js';

const none = <span className="text-muted">None</span>;
const humanize = (value) => (value ? value.replaceAll('_', ' ') : '');

/** "When, by whom" for one step of a change; actor values are auth identity IDs (OD5). */
function Step({ at, by }) {
  return (
    <div className="stack stack--tight">
      <DateText value={at} dateStyle="medium" timeStyle="short" />
      {by && <p className="text-small text-muted">by <code className="text-mono">{by}</code></p>}
    </div>
  );
}

function Change({ change, currency }) {
  const steps = [
    ['Created', change.createdAt, change.createdBy],
    ['Requested', change.requestedAt, change.requestedBy],
    ['Confirmed', change.confirmedAt, change.confirmedBy],
    ['Declined', change.declinedAt, change.declinedBy],
    ['Canceled', change.canceledAt, change.canceledBy],
  ].filter(([, at]) => at);
  const title = `Version ${change.version}${change.changeType ? `: ${humanize(change.changeType)}` : ''}`;
  return (
    <Card title={title} level={2} actions={<StatusBadge status={change.status} map={CHANGE_STATUS} />}>
      <div className="stack">
        <KeyValueList
          items={[
            ...steps.map(([term, at, by]) => ({ term, value: <Step at={at} by={by} /> })),
            ...(change.declinedReason ? [{ term: 'Decline reason', value: change.declinedReason }] : []),
            { term: 'Description', value: change.description || none },
            { term: 'Internal note', value: change.internalNote || none },
          ]}
        />
        <DataTable
          caption={`Actions in version ${change.version}`}
          columns={[
            { id: 'action', header: 'Action', rowHeader: true, cell: (a) => humanize(a.action) || none },
            {
              id: 'reference',
              header: 'Reference',
              cell: (a) => (a.reference || a.referenceId ? <span>{humanize(a.reference)} {a.referenceId && <code className="text-mono">{a.referenceId}</code>}</span> : none),
            },
            { id: 'amount', header: 'Amount', align: 'end', cell: (a) => (a.amount === null || a.amount === undefined ? none : <MoneyText amount={a.amount} currency={currency} />) },
            { id: 'applied', header: 'Applied', cell: (a) => (a.applied ? 'Yes' : 'No') },
            { id: 'note', header: 'Internal note', cell: (a) => a.internalNote || none },
          ]}
          rows={change.actions}
          getRowLabel={(a) => `action ${a.ordering}`}
          empty={<p className="text-muted">No actions recorded.</p>}
        />
      </div>
    </Card>
  );
}

function ChangeHistory({ storeId, orderId }) {
  const changes = useOrderChanges(storeId, orderId);
  const order = useOrder(storeId, orderId); // for the currency only; usually cached from the summary tab
  if (!changes.data) return <OrderQueryState query={changes} what="change history" />;
  // The backend returns oldest first; show the latest change on top, as other histories do. Records are shown as
  // returned and never edited here: changes are made through order workflows, not this page.
  const newestFirst = [...changes.data.changes].reverse();
  return (
    <>
      <OrderTabs orderId={orderId} />
      {newestFirst.length ? (
        newestFirst.map((change) => <Change key={change.id} change={change} currency={currencyOf(order.data)} />)
      ) : (
        <EmptyState title="No changes yet">
          <p className="text-muted">Edits, returns, exchanges and claims appear here as versioned changes once they are made.</p>
        </EmptyState>
      )}
    </>
  );
}

/** /orders/:id/changes: the order's versioned change history, read only (TASK-011, backend E08-T06-A). */
export function OrderChangesPage() {
  return <OrderRoute>{(storeId, id) => <ChangeHistory storeId={storeId} orderId={id} />}</OrderRoute>;
}

export default OrderChangesPage;
