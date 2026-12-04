import { Link } from 'react-router';
import { Badge, DateText, KeyValueList, StatusBadge } from '@common/components/ui';
import { FULFILLMENT_STATE, SELF_DELIVERY_PROVIDER } from '@features/oms';

/** Phase 1 serves the store's own handling only: self-delivery and stall pickup (user decision 2026-12-04 (E12)). */
export const isOwnHandling = (fulfillment) => fulfillment?.providerId === SELF_DELIVERY_PROVIDER;

export function ProviderBadge({ fulfillment }) {
  return isOwnHandling(fulfillment) ? <Badge tone="info">Self-delivery or pickup</Badge> : <Badge tone="neutral">Carrier: {fulfillment?.providerId || 'unknown'}</Badge>;
}

/** Status, order, provider, location and the times of one fulfillment. `canOpenOrder`: the caller has `order.read`. */
export function FulfillmentSummary({ fulfillment, locationName, canOpenOrder }) {
  const order = canOpenOrder ? <Link to={`/orders/${encodeURIComponent(fulfillment.orderId)}`}>{fulfillment.orderId}</Link> : <code className="text-mono">{fulfillment.orderId}</code>;
  return (
    <KeyValueList
      items={[
        { term: 'Status', value: <StatusBadge status={fulfillment.status} map={FULFILLMENT_STATE} /> },
        { term: 'Order', value: order },
        { term: 'Handled by', value: <ProviderBadge fulfillment={fulfillment} /> },
        { term: 'Location', value: locationName(fulfillment.locationId) },
        ...(fulfillment.packedAt ? [{ term: 'Packed', value: <DateText value={fulfillment.packedAt} /> }] : []),
        ...(fulfillment.shippedAt ? [{ term: 'Shipped', value: <DateText value={fulfillment.shippedAt} /> }] : []),
        ...(fulfillment.deliveredAt ? [{ term: 'Delivered', value: <DateText value={fulfillment.deliveredAt} /> }] : []),
        ...(fulfillment.canceledAt ? [{ term: 'Canceled', value: <DateText value={fulfillment.canceledAt} /> }] : []),
      ]}
    />
  );
}
