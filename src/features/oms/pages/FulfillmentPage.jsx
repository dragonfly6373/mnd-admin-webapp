import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { PageActions, usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { Alert, Button, Card, DataTable, DateText, EmptyState, ErrorState, KeyValueList, LinkButton, LoadingState, QuantityText, StatusBadge } from '@common/components/ui';
import { AccessDeniedPage } from '@features/iam';
import { RequireStore, useCurrentStore, useStockLocationNames } from '@features/storeconfig';
import { FulfillmentActionDialog } from '../components/FulfillmentActionDialog.jsx';
import { useFulfillment, useFulfillmentAccess } from '../hooks/useFulfillments.js';
import { useCachedOrder } from '../hooks/useOrders.js';
import { Codes } from '../utils/order-copy.js';
import { FULFILLMENT_ACTIONS, FULFILLMENT_MODE, FULFILLMENT_STATE, FulfillmentCodes, FulfillmentMode, FulfillmentStatus, nextSteps, SELF_DELIVERY_PROVIDER } from '../utils/fulfillment-copy.js';

const none = <span className="text-muted">None</span>;
const code = (value) => (value ? <code className="text-mono">{value}</code> : none);
const date = (value) => (value ? <DateText value={value} dateStyle="medium" timeStyle="short" /> : none);

/** What the person cannot do next, and the code it needs: listed, never hidden silently (RULES §8). */
function MissingSteps({ missing }) {
  if (!missing.length) return null;
  return (
    <Alert tone="info" title="Some steps need another permission.">
      <ul className="stack stack--tight">
        {missing.map(({ action, code: needed }) => (
          <li key={action}>
            {FULFILLMENT_ACTIONS[action].label} needs <code className="text-mono">{needed}</code> in this store.
          </li>
        ))}
      </ul>
    </Alert>
  );
}

function Detail({ storeId, fulfillmentId }) {
  const query = useFulfillment(storeId, fulfillmentId);
  const { codes, canReadLocations } = useFulfillmentAccess();
  const { permissions } = useCurrentStore();
  const [open, setOpen] = useState(null);
  const data = query.data;
  const names = useStockLocationNames(storeId, data?.locationId ? [data.locationId] : [], { enabled: canReadLocations });
  // Pickup or delivery is on the order, not the fulfillment: known only when the order was already read (no new read).
  const mode = useCachedOrder(storeId, data?.orderId ?? '')?.fulfillmentMode ?? null;
  usePageTitle(data ? `Fulfillment ${data.id}` : null);

  if (!data) {
    if (query.isPending) return <LoadingState label="Loading the fulfillment…" />;
    if (query.error?.kind === 'forbidden') return <AccessDeniedPage />;
    if (query.error?.kind === 'not-found') {
      return (
        <EmptyState title="Fulfillment not found" actions={<LinkButton to="/fulfillments">Back to fulfillments</LinkButton>}>
          <p className="text-muted">It may belong to another store, or the link may be wrong. With only the self-delivery permission, only self-delivery fulfillments can be opened.</p>
        </EmptyState>
      );
    }
    return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  }

  const { allowed, missing } = nextSteps(data, codes, { mode });
  const pickupReady = data.providerId === SELF_DELIVERY_PROVIDER && data.status === FulfillmentStatus.PACKED && mode === FulfillmentMode.PICKUP;
  const canReadOrder = permissions.includes(Codes.ORDER_READ);
  const held = data.status === FulfillmentStatus.AWAITING_RISK_CLEARANCE;

  return (
    <>
      {allowed.length > 0 && (
        <PageActions>
          {allowed.map((action) => {
            const copy = FULFILLMENT_ACTIONS[action];
            return (
              <Button key={action} variant={action === 'cancel' || (action === 'ship' && allowed.includes('handoff')) ? 'default' : 'primary'} icon={copy.icon} onClick={() => setOpen(action)}>
                {copy.label}
              </Button>
            );
          })}
        </PageActions>
      )}
      {held && (
        <Alert tone="warning" title="Held for risk review.">
          It cannot be packed or shipped until someone with <code className="text-mono">{FulfillmentCodes.RISK_CLEARANCE}</code> clears the hold.
        </Alert>
      )}
      {pickupReady && (
        <Alert tone="info" title="Ready for pickup.">
          The buyer collects this order in person. Hand it over when they arrive: that records it as shipped and delivered.
        </Alert>
      )}
      <MissingSteps missing={missing} />
      <div className="content-grid">
        <Card title="Fulfillment">
          <KeyValueList
            items={[
              { term: 'Status', value: <StatusBadge status={data.status} map={FULFILLMENT_STATE} /> },
              { term: 'Order', value: canReadOrder ? <Link to={`/orders/${encodeURIComponent(data.orderId)}`}>{code(data.orderId)}</Link> : code(data.orderId) },
              { term: 'Location', value: data.locationId ? names.get(data.locationId) ?? data.locationId : none },
              { term: 'Provider', value: code(data.providerId) },
              ...(mode ? [{ term: 'Delivery or pickup', value: FULFILLMENT_MODE[mode] ?? mode }] : []),
              { term: 'Shipping option', value: code(data.shippingOptionId) },
              { term: 'Fulfillment ID', value: code(data.id) },
            ]}
          />
        </Card>
        <Card title="Progress">
          <KeyValueList
            items={[
              { term: 'Packed', value: date(data.packedAt) },
              { term: 'Shipped', value: date(data.shippedAt) },
              { term: 'Delivered', value: date(data.deliveredAt) },
              ...(data.canceledAt ? [{ term: 'Canceled', value: date(data.canceledAt) }] : []),
            ]}
          />
        </Card>
      </div>
      <Card title="Items">
        <DataTable
          caption="Items in this fulfillment"
          columns={[
            {
              id: 'item',
              header: 'Item',
              rowHeader: true,
              cell: (i) => (
                <div className="stack stack--tight">
                  <span>{i.title || i.sku || i.lineItemId}</span>
                  {(i.sku || i.barcode) && <p className="text-small text-muted">{[i.sku, i.barcode].filter(Boolean).join(' · ')}</p>}
                </div>
              ),
            },
            { id: 'quantity', header: 'Quantity', align: 'end', cell: (i) => <QuantityText value={i.quantity} /> },
          ]}
          rows={data.items}
          getRowLabel={(i) => `item ${i.title || i.id}`}
          empty={<p className="text-muted">This fulfillment has no items.</p>}
        />
      </Card>
      {open && <FulfillmentActionDialog storeId={storeId} fulfillment={data} action={open} onClose={() => setOpen(null)} />}
    </>
  );
}

/** /fulfillments/:id: one fulfillment and its next steps (TASK-011, backend E09-T06; handoff E09-T08). */
export function FulfillmentPage() {
  const { id } = useParams();
  return <RequireStore>{(storeId) => <div key={`${storeId}:${id}`} className="stack"><Detail storeId={storeId} fulfillmentId={id} /></div>}</RequireStore>;
}

export default FulfillmentPage;
