import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Alert, Button, EmptyState, ErrorState, LoadingState } from '@common/components/ui';
import { AccessDeniedPage } from '@features/iam';
import { FULFILLMENT_ACTIONS, FulfillmentActionDialog, nextSteps } from '@features/oms';
import { RequireStore, useCurrentStore } from '@features/storeconfig';
import { FulfillmentSummary, isOwnHandling } from '../components/FulfillmentSummary.jsx';
import { PickPanel } from '../components/PickPanel.jsx';
import { useRefreshWarehouse, useWarehouseFulfillment, useWarehouseLocations } from '../hooks/useWarehouse.js';
import { WarehouseCodes } from '../utils/warehouse-copy.js';

/** The transitions this area offers (phase 1, own handling): pack (TASK-057), ship, deliver, handoff and cancel (TASK-058). */
export const AREA_ACTIONS = Object.freeze(['pack', 'ship', 'deliver', 'handoff', 'cancel']);

function Fulfillment({ storeId, fulfillmentId }) {
  const { permissions } = useCurrentStore();
  const view = useWarehouseFulfillment(storeId, fulfillmentId);
  const locations = useWarehouseLocations(storeId);
  const refresh = useRefreshWarehouse(storeId);
  const [action, setAction] = useState(null);

  if (view.isPending) return <LoadingState label="Loading the fulfillment…" />;
  if (view.error?.kind === 'forbidden') return <AccessDeniedPage />;
  if (view.error?.kind === 'not-found') {
    return (
      <EmptyState title="Fulfillment not available">
        <p className="text-muted">It does not exist in this store, or it is at a location you cannot work at.</p>
        <Link to="/warehouse/picking">Back to the pick list</Link>
      </EmptyState>
    );
  }
  if (view.error && !view.data) return <ErrorState error={view.error} onRetry={() => view.refetch()} />;

  const { fulfillment, version } = view.data;
  const nameOf = (id) => locations.data?.find((l) => l.id === id)?.name ?? id;
  const own = isOwnHandling(fulfillment);
  const { allowed, missing } = nextSteps(fulfillment, permissions);
  const offered = allowed.filter((a) => AREA_ACTIONS.includes(a));
  const missingHere = missing.filter((m) => AREA_ACTIONS.includes(m.action));
  const canPick = permissions.includes(WarehouseCodes.WAREHOUSE) && own && fulfillment.status === 'PLANNED';

  return (
    <div className="stack">
      {view.error && <Alert tone="warning" title="Could not refresh.">The numbers below may be out of date. <Button onClick={() => view.refetch()}>Try again</Button></Alert>}
      <FulfillmentSummary fulfillment={fulfillment} locationName={nameOf} canOpenOrder={permissions.includes('order.read')} />
      {!own && (
        <Alert tone="info" title="A carrier handles this fulfillment.">
          Labels and carrier tracking are not part of the Warehouse area yet. Use <Link to={`/fulfillments/${encodeURIComponent(fulfillment.id)}`}>Orders, Fulfillments</Link> for it.
        </Alert>
      )}
      {own && <PickPanel storeId={storeId} view={view.data} editable={canPick} />}
      {own && (
        <div className="stack">
          <div className="inline">
            {offered.map((a) => (
              <Button key={a} variant={a === 'cancel' ? 'danger' : 'primary'} icon={FULFILLMENT_ACTIONS[a].icon} onClick={() => setAction(a)}>
                {FULFILLMENT_ACTIONS[a].label}
              </Button>
            ))}
          </div>
          {missingHere.map((m) => (
            <p key={m.action} className="text-small text-muted">
              {FULFILLMENT_ACTIONS[m.action].label} needs <code className="text-mono">{m.code}</code>.
            </p>
          ))}
        </div>
      )}
      <p className="field-help">Updates every 10 seconds while this tab is open. Changes are sent with the version you see, so a change made at another station is never overwritten.</p>
      {action && (
        <FulfillmentActionDialog
          storeId={storeId}
          fulfillment={fulfillment}
          action={action}
          version={version}
          onClose={() => {
            setAction(null);
            refresh(fulfillment.id);
          }}
        />
      )}
    </div>
  );
}

/** /warehouse/fulfillments/:id: pick progress and the actions of one fulfillment (TASK-057, backend E12-T03-A). */
export function WarehouseFulfillmentPage() {
  const { id } = useParams();
  return <RequireStore>{(storeId) => <Fulfillment key={`${storeId}:${id}`} storeId={storeId} fulfillmentId={id} />}</RequireStore>;
}

export default WarehouseFulfillmentPage;
