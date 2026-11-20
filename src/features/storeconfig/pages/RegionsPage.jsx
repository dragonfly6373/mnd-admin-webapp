import { Alert, Badge, DataTable, EmptyState } from '@common/components/ui';
import { RequireStore } from '../components/RequireStore.jsx';
import { useRegions, useStoreSettings } from '../hooks/useStoreSettings.js';

const providers = (ids) => (ids.length ? ids.join(', ') : <span className="text-muted">None</span>);

function RegionList({ storeId }) {
  const regions = useRegions();
  const settings = useStoreSettings(storeId);
  const defaultRegionId = settings.data?.defaultRegionId;
  return (
    <div className="stack">
      <Alert tone="info" title="Read only.">
        Regions are shared by every store. Staff cannot edit them here yet; choose the store's default region on the Store page.
      </Alert>
      <DataTable
        caption="Regions"
        columns={[
          {
            id: 'name',
            header: 'Region',
            rowHeader: true,
            cell: (r) => (
              <span className="inline">
                {r.name}
                {r.regionId === defaultRegionId && <Badge tone="success">Store default</Badge>}
              </span>
            ),
          },
          { id: 'id', header: 'ID', cell: (r) => <code className="text-mono">{r.regionId}</code> },
          { id: 'currency', header: 'Currency', cell: (r) => `${r.currencyCode} (${r.currencyPrecision} ${r.currencyPrecision === 1 ? 'digit' : 'digits'})` },
          { id: 'taxes', header: 'Automatic taxes', cell: (r) => (r.automaticTaxes ? <Badge tone="success">On</Badge> : <Badge tone="warning">Off</Badge>) },
          { id: 'providers', header: 'Payment providers', cell: (r) => providers(r.enabledPaymentProviderIds) },
        ]}
        rows={regions.data ?? []}
        getRowId={(r) => r.regionId}
        loading={regions.isPending}
        error={regions.error}
        onRetry={() => regions.refetch()}
        empty={
          <EmptyState title="No regions yet">
            <p className="text-muted">Regions are set up on the backend.</p>
          </EmptyState>
        }
      />
    </div>
  );
}

/** /settings/regions: the shared regions, read-only (TASK-009; no staff write route on the backend). */
export function RegionsPage() {
  return <RequireStore>{(storeId) => <RegionList storeId={storeId} />}</RequireStore>;
}

export default RegionsPage;
