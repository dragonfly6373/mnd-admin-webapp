import { useState } from 'react';
import { Link } from 'react-router';
import { PageActions, usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { Alert, Button, Card, DataTable, DateText, KeyValueList, MoneyText, QuantityText, StatusBadge } from '@common/components/ui';
import { useSalesChannels } from '@features/storeconfig';
import { CancelUncollectedDialog } from '../components/CancelUncollectedDialog.jsx';
import { OrderQueryState, OrderRoute, OrderTabs } from '../components/OrderShell.jsx';
import { useFulfillmentAccess } from '../hooks/useFulfillments.js';
import { useOrder, useOrderAccess } from '../hooks/useOrders.js';
import { FULFILLMENT_MODE } from '../utils/fulfillment-copy.js';
import { currencyOf, FULFILLMENT_STATUS, mayCancelUncollected, ORDER_STATUS, orderLabel, PAYMENT_STATUS } from '../utils/order-copy.js';

const none = <span className="text-muted">None</span>;
const code = (value) => (value ? <code className="text-mono">{value}</code> : none);
const date = (value) => (value ? <DateText value={value} dateStyle="medium" timeStyle="short" /> : none);

/** An address snapshot as lines; masked values are shown as the backend sends them. */
function Address({ address }) {
  if (!address) return none;
  const name = [address.firstName, address.lastName].filter(Boolean).join(' ');
  const area = [address.city, address.province, address.postalCode].filter(Boolean).join(', ');
  const lines = [name, address.company, address.address1, address.address2, area, address.countryCode?.toUpperCase(), address.phone].filter(Boolean);
  return lines.length ? (
    <address className="stack stack--tight">
      {lines.map((line, i) => <p key={i}>{line}</p>)}
    </address>
  ) : none;
}

/** The buyer's note as typed, one paragraph per line (E08-T17; only sent with customer.contact.read). */
function Note({ text }) {
  const lines = (text ?? '').split(/\r?\n/).filter((line) => line.trim());
  return lines.length ? (
    <div className="stack stack--tight">
      {lines.map((line, i) => <p key={i}>{line}</p>)}
    </div>
  ) : none;
}

function Totals({ totals, currency }) {
  if (!totals) {
    return <Alert tone="warning" title="Totals unavailable.">The order's latest summary could not be read.</Alert>;
  }
  const money = (amount) => (amount === null || amount === undefined ? none : <MoneyText amount={amount} currency={currency} />);
  const reconciled = totals.capturedTotal !== null && totals.capturedTotal !== undefined;
  return (
    <div className="stack">
      <KeyValueList
        totals
        items={[
          { term: 'Merchandise', value: money(totals.merchandiseSubtotal) },
          { term: 'Merchandise discount', value: money(totals.merchandiseDiscount) },
          { term: 'Merchandise tax', value: money(totals.merchandiseTax) },
          { term: 'Shipping', value: money(totals.shippingSubtotal) },
          { term: 'Shipping discount', value: money(totals.shippingDiscount) },
          { term: 'Shipping tax', value: money(totals.shippingTax) },
          { term: 'Credit', value: money(totals.creditTotal) },
          { term: 'Total', value: money(totals.total) },
        ]}
      />
      {reconciled && (
        <KeyValueList
          items={[
            { term: 'Captured', value: money(totals.capturedTotal) },
            { term: 'Refunded', value: money(totals.refundedTotal) },
            { term: 'Net paid', value: money(totals.netPaidTotal) },
          ]}
        />
      )}
      <p className="field-help">Summary version {totals.summaryVersion}. {reconciled ? 'Paid amounts are what order management has reconciled.' : 'No payment has been reconciled with this order yet.'}</p>
    </div>
  );
}

function OrderDetail({ storeId, orderId }) {
  const order = useOrder(storeId, orderId);
  const { canManage, canReadCatalog, canReadCustomer } = useOrderAccess();
  const { canRead: canReadFulfillments } = useFulfillmentAccess();
  const channels = useSalesChannels(storeId);
  const [canceling, setCanceling] = useState(false);
  usePageTitle(order.data ? `Order ${orderLabel(order.data)}` : null);
  if (!order.data) return <OrderQueryState query={order} what="order" />;
  const data = order.data;
  const currency = currencyOf(data);
  const channelName = (id) => (channels.data ?? []).find((c) => c.id === id)?.name ?? id;
  const productCell = (item) => {
    const title = item.title || item.variantTitle || item.sku || item.lineItemId;
    return (
      <div className="stack stack--tight">
        {canReadCatalog && item.productId ? <Link to={`/catalog/products/${encodeURIComponent(item.productId)}`}>{title}</Link> : <span>{title}</span>}
        {(item.variantTitle || item.sku) && <p className="text-small text-muted">{[item.variantTitle, item.sku].filter(Boolean).join(' · ')}</p>}
      </div>
    );
  };
  const qty = (value) => <QuantityText value={value} />;

  return (
    <>
      {canManage && mayCancelUncollected(data) && (
        <PageActions>
          <Button variant="danger" icon="close" onClick={() => setCanceling(true)}>Cancel uncollected order</Button>
        </PageActions>
      )}
      {canceling && <CancelUncollectedDialog storeId={storeId} order={data} onClose={() => setCanceling(false)} />}
      <OrderTabs orderId={data.id} />
      {/* Status and customer first (they lead on a phone); the wide tables get the full width. */}
      <div className="content-grid">
        <Card title="Order">
          <KeyValueList
            items={[
              { term: 'Status', value: <StatusBadge status={data.status} map={ORDER_STATUS} /> },
              { term: 'Fulfillment', value: <StatusBadge status={data.fulfillmentStatus} map={FULFILLMENT_STATUS} /> },
              { term: 'Delivery or pickup', value: FULFILLMENT_MODE[data.fulfillmentMode] ?? <span className="text-muted">Not recorded</span> },
              { term: 'Payment (reconciled)', value: <StatusBadge status={data.paymentStatus} map={PAYMENT_STATUS} /> },
              { term: 'Placed', value: date(data.createdAt) },
              ...(data.canceledAt ? [{ term: 'Canceled', value: date(data.canceledAt) }] : []),
              { term: 'Sales channel', value: data.salesChannelId ? channelName(data.salesChannelId) : none },
              { term: 'Region', value: code(data.regionId) },
              { term: 'Currency', value: currency || none },
              { term: 'Locale', value: data.locale || none },
              { term: 'Order version', value: data.version },
              { term: 'Order ID', value: code(data.id) },
            ]}
          />
          <p className="field-help">Payment status comes from order management's reconciliation and can lag behind the payment provider.</p>
        </Card>
        <Card title="Customer">
          {data.contactMasked ? (
            <Alert tone="info" title="Contact details are masked.">Seeing them in full, and the buyer’s note, needs the customer contact permission in this store.</Alert>
          ) : (
            <Alert tone="info" title="Full contact details.">Each view of them is recorded in the audit log.</Alert>
          )}
          <KeyValueList
            items={[
              {
                term: 'Customer ID',
                value: canReadCustomer && data.customerId ? <Link to={`/customers/${encodeURIComponent(data.customerId)}`}>{code(data.customerId)}</Link> : code(data.customerId),
              },
              { term: 'Email', value: data.email || none },
              { term: 'Shipping address', value: <Address address={data.shippingAddress} /> },
              { term: 'Billing address', value: <Address address={data.billingAddress} /> },
              ...(data.contactMasked ? [] : [{ term: 'Buyer’s note', value: <Note text={data.buyerNote} /> }]),
            ]}
          />
        </Card>
      </div>
      <Card title="Items">
        <DataTable
          caption="Order lines (current version)"
          columns={[
            { id: 'product', header: 'Product', rowHeader: true, cell: productCell },
            { id: 'price', header: 'Unit price', align: 'end', cell: (i) => <MoneyText amount={i.unitPrice} currency={currency} /> },
            { id: 'qty', header: 'Ordered', align: 'end', cell: (i) => qty(i.quantity) },
            { id: 'fulfilled', header: 'Fulfilled', align: 'end', cell: (i) => qty(i.fulfilledQuantity) },
            { id: 'shipped', header: 'Shipped', align: 'end', cell: (i) => qty(i.shippedQuantity) },
            { id: 'delivered', header: 'Delivered', align: 'end', cell: (i) => qty(i.deliveredQuantity) },
            { id: 'returns', header: 'Return requested', align: 'end', cell: (i) => qty(i.returnRequestedQuantity) },
          ]}
          rows={data.items}
          getRowId={(i) => i.orderItemId}
          getRowLabel={(i) => `line ${i.title || i.orderItemId}`}
          empty={<p className="text-muted">This order has no lines.</p>}
        />
      </Card>
      <div className="content-grid">
        <Card title="Totals">
          <Totals totals={data.totals} currency={currency} />
        </Card>
        <div className="stack">
          <Card title="Shipping methods">
            {data.shippingMethods.length ? (
              <KeyValueList
                items={data.shippingMethods.map((m) => ({
                  key: m.id,
                  term: m.name || m.shippingOptionId || m.id,
                  value: (
                    <>
                      <MoneyText amount={m.amount} currency={currency} /> <span className="text-small text-muted">{m.taxInclusive ? 'tax included' : 'plus tax'}</span>
                    </>
                  ),
                }))}
              />
            ) : (
              <p className="text-muted">No shipping method.</p>
            )}
          </Card>
          <Card title="Promotions">
            {data.promotionIds.length ? (
              <ul className="stack stack--tight">
                {data.promotionIds.map((id) => <li key={id}>{code(id)}</li>)}
              </ul>
            ) : (
              <p className="text-muted">No promotion applied.</p>
            )}
          </Card>
        </div>
      </div>
      <Card title="Fulfillments">
        <DataTable
          caption="Fulfillments of this order"
          columns={[
            {
              id: 'id',
              header: 'Fulfillment',
              rowHeader: true,
              cell: (f) => (canReadFulfillments ? <Link to={`/fulfillments/${encodeURIComponent(f.id)}`}>{code(f.id)}</Link> : code(f.id)),
            },
            { id: 'location', header: 'Location', cell: (f) => code(f.locationId) },
            { id: 'provider', header: 'Provider', cell: (f) => code(f.providerId) },
            { id: 'packed', header: 'Packed', cell: (f) => date(f.packedAt) },
            { id: 'shipped', header: 'Shipped', cell: (f) => date(f.shippedAt) },
            { id: 'delivered', header: 'Delivered', cell: (f) => date(f.deliveredAt) },
            { id: 'canceled', header: 'Canceled', cell: (f) => date(f.canceledAt) },
          ]}
          rows={data.fulfillments}
          getRowLabel={(f) => `fulfillment ${f.id}`}
          empty={<p className="text-muted">Nothing has been fulfilled yet.</p>}
        />
      </Card>
    </>
  );
}

/**
 * /orders/:id: one order (TASK-011, backend E08-T06-A). Its one write is "Cancel uncollected order" (backend E08-T15),
 * offered with `order.manage` while the order may still be canceled.
 */
export function OrderPage() {
  return <OrderRoute>{(storeId, id) => <OrderDetail storeId={storeId} orderId={id} />}</OrderRoute>;
}

export default OrderPage;
