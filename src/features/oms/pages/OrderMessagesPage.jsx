import { OrderRoute, OrderTabs } from '../components/OrderShell.jsx';
import { OrderMessages } from '../components/OrderMessages.jsx';
import { useOrderAccess } from '../hooks/useOrders.js';

function Messages({ storeId, orderId }) {
  const { canManage } = useOrderAccess();
  return (
    <>
      <OrderTabs orderId={orderId} />
      <OrderMessages storeId={storeId} orderId={orderId} canSend={canManage} />
    </>
  );
}

/** /orders/:id/messages: the buyer's conversation about this order (TASK-049, backend E21-T02, `order.read`). */
export function OrderMessagesPage() {
  return <OrderRoute>{(storeId, id) => <Messages storeId={storeId} orderId={id} />}</OrderRoute>;
}

export default OrderMessagesPage;
