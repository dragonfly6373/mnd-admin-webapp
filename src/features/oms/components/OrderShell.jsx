import { useParams } from 'react-router';
import { EmptyState, ErrorState, LinkButton, LinkTabs, LoadingState } from '@common/components/ui';
import { AccessDeniedPage } from '@features/iam';
import { usePaymentAccess } from '@features/payment';
import { RequireStore } from '@features/storeconfig';
import { useFulfillmentAccess } from '../hooks/useFulfillments.js';

/**
 * The tabs shared by an order's pages. Payments (TASK-012) is offered only with `payment.read` in the current store,
 * and Fulfillments (backend E09-T06) only with a fulfillment code; `order.read` includes neither. Returns and claims are
 * not offered until backend E08-T04 delivers them; cancel-uncollected (E08-T15) is an action on the Summary tab.
 */
export function OrderTabs({ orderId }) {
  const { canRead: canReadPayments } = usePaymentAccess();
  const { canRead: canReadFulfillments } = useFulfillmentAccess();
  const base = `/orders/${encodeURIComponent(orderId)}`;
  const items = [
    { to: base, label: 'Summary' },
    ...(canReadFulfillments ? [{ to: `${base}/fulfillments`, label: 'Fulfillments' }] : []),
    ...(canReadPayments ? [{ to: `${base}/payments`, label: 'Payments' }] : []),
    { to: `${base}/messages`, label: 'Messages' },
    { to: `${base}/changes`, label: 'Change history' },
  ];
  return <LinkTabs label="Order sections" items={items} />;
}

/** Loading, access and not-found states of a query about one order, before it has data. */
export function OrderQueryState({ query, what }) {
  if (query.isPending) return <LoadingState label={`Loading the ${what}…`} />;
  if (query.error?.kind === 'forbidden') return <AccessDeniedPage />;
  if (query.error?.kind === 'not-found') {
    return (
      <EmptyState title="Order not found" actions={<LinkButton to="/orders">Back to orders</LinkButton>}>
        <p className="text-muted">It may belong to another store, or the link may be wrong.</p>
      </EmptyState>
    );
  }
  if (query.error) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  return null;
}

/** Wraps an order page in the store context; the page remounts when the store or order changes. */
export function OrderRoute({ children: render }) {
  const { id } = useParams();
  return <RequireStore>{(storeId) => <div key={`${storeId}:${id}`} className="stack">{render(storeId, id)}</div>}</RequireStore>;
}
