import { Alert, Button, Card, DataTable, EmptyState, FilterBar, Pagination, Select, useUrlFilters } from '@common/components/ui';
import { RequireStore } from '@features/storeconfig';
import { MAX_LIMIT } from '../api/fulfillment-api.js';
import { useShippingOptions, useShippingProfiles } from '../hooks/useFulfillments.js';

const LIMIT = 20;
const none = <span className="text-muted">None</span>;
const code = (value) => (value ? <code className="text-mono">{value}</code> : none);
const humanize = (value) => (value ? value.replaceAll('_', ' ').toLowerCase() : '');

function Shipping({ storeId }) {
  const { filters, setFilters, reset } = useUrlFilters({ profile: '', page: '0' });
  const page = Number(filters.page) || 0;
  const profiles = useShippingProfiles(storeId);
  const options = useShippingOptions(storeId, { shippingProfileId: filters.profile, page, limit: LIMIT });
  const profileRows = profiles.data?.rows ?? [];
  const profileName = (id) => profileRows.find((p) => p.id === id)?.name ?? id;
  const active = filters.profile ? [{ key: 'profile', label: `Profile: ${profileName(filters.profile)}`, onRemove: () => setFilters({ profile: '' }) }] : [];

  return (
    <div className="stack">
      <Alert tone="info">Shipping profiles and options are read only here. They are shared by every store, and the backend has no staff routes to change them yet.</Alert>
      <Card title="Profiles">
        <DataTable
          caption="Shipping profiles"
          columns={[
            { id: 'name', header: 'Profile', rowHeader: true, cell: (p) => p.name || p.id },
            { id: 'type', header: 'Type', cell: (p) => humanize(p.type) || none },
            { id: 'id', header: 'ID', cell: (p) => code(p.id) },
          ]}
          rows={profileRows}
          getRowLabel={(p) => `profile ${p.name || p.id}`}
          loading={profiles.isFetching}
          error={profiles.error}
          onRetry={() => profiles.refetch()}
          rowActions={(p) => [{ id: 'options', label: 'Show its options', icon: 'filter-variant', onSelect: () => setFilters({ profile: p.id }) }]}
          empty={<EmptyState title="No shipping profiles"><p className="text-muted">None are set up yet.</p></EmptyState>}
        />
        {(profiles.data?.total ?? 0) > MAX_LIMIT && <p className="text-small text-muted">Showing the first {MAX_LIMIT} of {profiles.data.total} profiles.</p>}
      </Card>
      <Card title="Options">
        <div className="stack">
          <FilterBar label="Shipping option filters" active={active} onClearAll={reset}>
            <Select
              label="Profile"
              value={filters.profile}
              onChange={(e) => setFilters({ profile: e.target.value })}
              options={[{ value: '', label: 'Any profile' }, ...profileRows.map((p) => ({ value: p.id, label: p.name || p.id }))]}
            />
          </FilterBar>
          <DataTable
            caption="Shipping options"
            columns={[
              {
                id: 'name',
                header: 'Option',
                rowHeader: true,
                cell: (o) => (
                  <div className="stack stack--tight">
                    <span>{o.name || o.id}</span>
                    {o.typeLabel && <p className="text-small text-muted">{o.typeLabel}</p>}
                  </div>
                ),
              },
              { id: 'profile', header: 'Profile', cell: (o) => (o.shippingProfileId ? profileName(o.shippingProfileId) : none) },
              { id: 'provider', header: 'Provider', cell: (o) => code(o.providerId) },
              { id: 'carrier', header: 'Carrier', cell: (o) => code(o.carrierId) },
              { id: 'price', header: 'Price type', cell: (o) => humanize(o.priceType) || none },
              { id: 'zone', header: 'Service zone', cell: (o) => code(o.serviceZoneId) },
            ]}
            rows={options.data?.rows ?? []}
            getRowLabel={(o) => `option ${o.name || o.id}`}
            loading={options.isFetching}
            error={options.error}
            onRetry={() => options.refetch()}
            empty={
              <EmptyState title={active.length ? 'No options in this profile' : 'No shipping options'} actions={active.length ? <Button onClick={reset}>Show every option</Button> : null}>
                <p className="text-muted">{active.length ? 'This profile has no shipping options.' : 'None are set up yet.'}</p>
              </EmptyState>
            }
          />
          {options.data && options.data.total > 0 && (
            <Pagination label="Shipping option pages" page={page} limit={LIMIT} total={options.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />
          )}
        </div>
      </Card>
    </div>
  );
}

/** /fulfillments/shipping-profiles: shared shipping profiles and options, read only (TASK-011, backend E09-T06 OP1 = A). */
export function ShippingProfilesPage() {
  return <RequireStore>{(storeId) => <Shipping key={storeId} storeId={storeId} />}</RequireStore>;
}

export default ShippingProfilesPage;
