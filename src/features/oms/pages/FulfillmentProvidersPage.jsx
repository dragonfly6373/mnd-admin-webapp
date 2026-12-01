import { Alert, Badge, Button, Card, EmptyState, ErrorState, LoadingState } from '@common/components/ui';
import { RequireStore, useStockLocationList } from '@features/storeconfig';
import { useFulfillmentAccess, useLocationProviders } from '../hooks/useFulfillments.js';
import { FulfillmentCodes } from '../utils/fulfillment-copy.js';

/** The first page of locations is the backend's largest (100). */
const LOCATION_PAGE = 100;

/** One location's providers: each ID, self-delivery marked; loading, failure and none said in words. */
function Providers({ query }) {
  if (!query || query.isPending) return <span className="text-muted">Loading…</span>;
  if (query.error) {
    return (
      <span className="inline">
        <span className="text-muted">Could not be loaded.</span>
        <Button onClick={() => query.refetch()}>Retry</Button>
      </span>
    );
  }
  if (!query.data.length) return <p className="text-muted">No enabled provider.</p>;
  return (
    <ul className="list-reset stack stack--tight">
      {query.data.map((p) => (
        <li key={p.id} className="inline">
          <code className="text-mono">{p.id}</code>
          {p.isSelfDelivery && <Badge tone="info">Self-delivery</Badge>}
        </li>
      ))}
    </ul>
  );
}

function ProviderList({ storeId }) {
  const { canReadLocations } = useFulfillmentAccess();
  const locations = useStockLocationList(storeId, { enabled: canReadLocations });
  const rows = locations.data?.rows ?? [];
  const providers = useLocationProviders(
    storeId,
    rows.map((l) => l.id),
  );

  if (!canReadLocations) {
    return (
      <Alert tone="info" title="Listing locations needs another permission.">
        Providers are shown per stock location, and listing the locations needs <code className="text-mono">{FulfillmentCodes.INVENTORY_READ}</code> in this store.
      </Alert>
    );
  }
  return (
    <div className="stack">
      <Alert tone="info">
        A fulfillment can leave a location only with a provider listed for it. Only enabled providers are shown. Providers are linked to locations by the
        platform team, so this list is read only.
      </Alert>
      {locations.error ? (
        <ErrorState error={locations.error} onRetry={() => locations.refetch()} />
      ) : !locations.data ? (
        <LoadingState label="Loading stock locations…" />
      ) : !rows.length ? (
        <EmptyState title="No stock locations">
          <p className="text-muted">There is no stock location to list providers for.</p>
        </EmptyState>
      ) : (
        // One card per location, not a table: two short columns of codes, read on a phone as often as at a desk.
        <ul className="list-reset stack" aria-label="Providers by stock location">
          {rows.map((l) => (
            <li key={l.id}>
              <Card title={l.name || l.id} level={2}>
                <p className="text-small text-muted">
                  Location <code className="text-mono">{l.id}</code>
                </p>
                <Providers query={providers.byId.get(l.id)} />
              </Card>
            </li>
          ))}
        </ul>
      )}
      {(locations.data?.total ?? 0) > LOCATION_PAGE && <p className="text-small text-muted">Showing the first {LOCATION_PAGE} of {locations.data.total} locations.</p>}
    </div>
  );
}

/** /fulfillments/providers: the providers each stock location can fulfill with (TASK-011, backend E09-T11 D1). */
export function FulfillmentProvidersPage() {
  return <RequireStore>{(storeId) => <ProviderList key={storeId} storeId={storeId} />}</RequireStore>;
}

export default FulfillmentProvidersPage;
