import { useState } from 'react';
import { PageActions, usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { Alert, Button, EmptyState } from '@common/components/ui';
import { OrderQueryState, OrderRoute, OrderTabs } from '../components/OrderShell.jsx';
import { FulfillmentTable } from '../components/FulfillmentTable.jsx';
import { PlanFulfillmentDrawer } from '../components/PlanFulfillmentDrawer.jsx';
import { useFulfillmentAccess, useFulfillments } from '../hooks/useFulfillments.js';
import { useOrder } from '../hooks/useOrders.js';
import { MAX_LIMIT } from '../api/fulfillment-api.js';
import { orderLabel } from '../utils/order-copy.js';
import { FulfillmentCodes, FulfillmentMode } from '../utils/fulfillment-copy.js';

function Fulfillments({ storeId, orderId }) {
  const order = useOrder(storeId, orderId);
  const { canPlan, selfDeliveryOnly } = useFulfillmentAccess();
  const fulfillments = useFulfillments(storeId, { orderId, page: 0, limit: MAX_LIMIT });
  const [planning, setPlanning] = useState(false);
  usePageTitle(order.data ? `Fulfillments of order ${orderLabel(order.data)}` : null);
  if (!order.data) return <OrderQueryState query={order} what="order" />;
  const canceled = order.data.status === 'canceled';
  const total = fulfillments.data?.total ?? 0;

  return (
    <>
      {canPlan && !canceled && (
        <PageActions>
          <Button variant="primary" icon="plus" onClick={() => setPlanning(true)}>Plan fulfillment</Button>
        </PageActions>
      )}
      <OrderTabs orderId={order.data.id} />
      {canceled && <Alert tone="info">This order is canceled, so nothing more can be fulfilled.</Alert>}
      {!canPlan && !canceled && (
        <Alert tone="info">Planning a fulfillment needs <code className="text-mono">{FulfillmentCodes.WAREHOUSE}</code> in this store.</Alert>
      )}
      {order.data.fulfillmentMode === FulfillmentMode.PICKUP && !canceled && (
        <Alert tone="info" title="The buyer collects this order.">
          It is a pickup, so there is no delivery address. Once a fulfillment is packed, open it and hand it over when the buyer arrives.
        </Alert>
      )}
      {selfDeliveryOnly && <Alert tone="info">Only this order’s self-delivery fulfillments are listed: your permission in this store is for delivering orders yourself.</Alert>}
      <FulfillmentTable
        storeId={storeId}
        caption="Fulfillments of this order"
        rows={fulfillments.data?.rows ?? []}
        query={fulfillments}
        showOrder={false}
        empty={
          <EmptyState title="No fulfillments yet">
            <p className="text-muted">{canPlan && !canceled ? 'Plan one to start packing this order.' : 'They appear here once someone plans them.'}</p>
          </EmptyState>
        }
      />
      {total > MAX_LIMIT && <p className="text-small text-muted">Showing the first {MAX_LIMIT} of {total}. Find the others on the Fulfillments page.</p>}
      {planning && <PlanFulfillmentDrawer storeId={storeId} order={order.data} onClose={() => setPlanning(false)} />}
    </>
  );
}

/** /orders/:id/fulfillments: the order's fulfillments and "Plan fulfillment" (TASK-011, backend E09-T06, E09-T08). */
export function OrderFulfillmentsPage() {
  return <OrderRoute>{(storeId, id) => <Fulfillments storeId={storeId} orderId={id} />}</OrderRoute>;
}

export default OrderFulfillmentsPage;
