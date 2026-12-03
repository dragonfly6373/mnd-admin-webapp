import { Link } from 'react-router';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { DataTable, DateText, EmptyState, MoneyText, FilterBar, LinkButton, Pagination, SearchInput, Select, StatusBadge, useUrlFilters } from '@common/components/ui';
import { useClusters } from '../hooks/useLocalMarket.js';
import { MODULE_OFF } from '../utils/stall-copy.js';
import { CLUSTER_STATUS } from '../utils/cluster-form.js';

const LIMIT = 20;

/** /system/local-market/clusters: the market clusters, platform staff (TASK-031, backend E19-T02, E19-T13). */
export function ClustersPage() {
  const { filters, setFilters } = useUrlFilters({ status: '', q: '', page: '0' });
  const page = Number(filters.page) || 0;
  const status = CLUSTER_STATUS[filters.status] ? filters.status : '';
  const clusters = useClusters({ status, q: filters.q, page, limit: LIMIT });
  if (clusters.error?.kind === 'not-found') {
    return <EmptyState title="Local market is not available"><p className="text-muted">{MODULE_OFF}</p></EmptyState>;
  }
  return (
    <div className="stack">
      <PageActions><LinkButton to="/system/local-market/clusters/new" icon="plus" variant="primary">New cluster</LinkButton></PageActions>
      <FilterBar label="Cluster filters">
        <SearchInput label="Search" value={filters.q} onChange={(q) => setFilters({ q, page: '0' })} help="Code or name" />
        <Select label="Status" value={status} onChange={(e) => setFilters({ status: e.target.value, page: '0' })} options={[{ value: '', label: 'All' }, ...Object.entries(CLUSTER_STATUS).map(([value, { label }]) => ({ value, label }))]} />
      </FilterBar>
      <DataTable
        caption="Market clusters"
        columns={[
          { id: 'code', header: 'Code', rowHeader: true, cell: (c) => <Link to={`/system/local-market/clusters/${encodeURIComponent(c.id)}`}><code className="text-mono">{c.code}</code></Link> },
          { id: 'name', header: 'Name', cell: (c) => c.name },
          { id: 'where', header: 'Where', cell: (c) => [c.ward, c.district, c.province].filter(Boolean).join(', ') },
          { id: 'radius', header: 'Coverage', align: 'end', cell: (c) => `${c.coverageRadiusM} m` },
          { id: 'fee', header: 'Daily fee', align: 'end', cell: (c) => (c.defaultDailyFee === null || c.defaultDailyFee === undefined ? '—' : <MoneyText amount={c.defaultDailyFee} currency="VND" />) },
          { id: 'status', header: 'Status', cell: (c) => <StatusBadge status={c.status} map={CLUSTER_STATUS} /> },
          { id: 'updated', header: 'Changed', cell: (c) => <DateText value={c.updatedAt} /> },
        ]}
        rows={clusters.data?.rows ?? []}
        getRowId={(c) => c.id}
        getRowLabel={(c) => `cluster ${c.code}`}
        loading={clusters.isFetching}
        error={clusters.error}
        onRetry={() => clusters.refetch()}
        empty={<EmptyState title="No clusters"><p className="text-muted">Create a cluster to let stalls apply to it.</p></EmptyState>}
      />
      {clusters.data && clusters.data.total > 0 && <Pagination label="Cluster pages" page={page} limit={LIMIT} total={clusters.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />}
    </div>
  );
}
