import { useQueryClient } from '@tanstack/react-query';
import { OrderPayments, useOrderPayments } from '@features/payment';
import { OrderQueryState, OrderRoute, OrderTabs } from '../components/OrderShell.jsx';
import { orderKeys } from '../hooks/useOrders.js';

function Payments({ storeId, orderId }) {
  const payments = useOrderPayments(storeId, orderId);
  const queryClient = useQueryClient();
  // A capture or refund may change what OMS reconciles (payment status, paid totals) once it catches up.
  const refreshOrder = () => {
    queryClient.invalidateQueries({ queryKey: orderKeys.detail({ kind: 'order', id: orderId }) });
    queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
  };
  if (!payments.data) return <OrderQueryState query={payments} what="payments" />;
  return (
    <>
      <OrderTabs orderId={orderId} />
      <OrderPayments storeId={storeId} orderId={orderId} payments={payments.data} onChanged={refreshOrder} />
    </>
  );
}

/** /orders/:id/payments: the order's collections, payments, captures and refunds (TASK-012, backend E07-T11/T12). */
export function OrderPaymentsPage() {
  return <OrderRoute>{(storeId, id) => <Payments storeId={storeId} orderId={id} />}</OrderRoute>;
}

export default OrderPaymentsPage;
