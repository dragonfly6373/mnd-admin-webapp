import { Alert, Card, DateText, EmptyState, ErrorState, KeyValueList, LoadingState, StatusBadge, DataTable } from '@common/components/ui';
import { OpsNotice } from '../components/OpsNotice.jsx';
import { useCanReadSearch, useSearchIndexes } from '../hooks/useOpsReads.js';
import { INDEX_STATUS, SYNC_STATUS } from '../utils/ops-copy.js';

function Index({ index }) {
  return (
    <Card title={index.name}>
      <KeyValueList items={[{ term: 'Active version', value: index.activeVersion ?? <span className="text-muted">None</span> }]} />
      <DataTable
        caption={`Versions of ${index.name}`}
        columns={[
          { id: 'version', header: 'Version', rowHeader: true, cell: (v) => v.version },
          { id: 'provider', header: 'Provider', cell: (v) => v.provider },
          { id: 'status', header: 'Status', cell: (v) => <StatusBadge status={v.status} map={INDEX_STATUS} /> },
          { id: 'sync', header: 'Latest sync', cell: (v) => (v.sync ? <StatusBadge status={v.sync.status} map={SYNC_STATUS} /> : <span className="text-muted">Never ran</span>) },
          { id: 'docs', header: 'Documents synced', align: 'end', cell: (v) => v.sync?.documentsSynced ?? <span className="text-muted">-</span> },
          { id: 'started', header: 'Started', cell: (v) => (v.sync?.startedAt ? <DateText value={v.sync.startedAt} dateStyle="medium" timeStyle="short" /> : <span className="text-muted">-</span>) },
          { id: 'completed', header: 'Completed', cell: (v) => (v.sync?.completedAt ? <DateText value={v.sync.completedAt} dateStyle="medium" timeStyle="short" /> : <span className="text-muted">-</span>) },
          { id: 'error', header: 'Sync error', cell: (v) => v.sync?.error ?? <span className="text-muted">-</span> },
        ]}
        rows={index.versions ?? []}
        getRowId={(v) => String(v.version)}
        getRowLabel={(v) => `version ${v.version} of ${index.name}`}
        empty={<EmptyState title="No versions" />}
      />
    </Card>
  );
}

function Status() {
  const indexes = useSearchIndexes();
  if (indexes.isPending) return <LoadingState label="Loading the search indexes…" />;
  if (indexes.error) return <ErrorState error={indexes.error} onRetry={() => indexes.refetch()} />;
  if (!indexes.data.length) return <EmptyState title="No search indexes"><p className="text-muted">No index has been created yet.</p></EmptyState>;
  return (
    <div className="stack">
      <Alert tone="info" title="Read-only.">This shows each index version and its newest sync. Rebuilding an index is not an operator action yet, so there is no reindex control. Reload the page to refresh.</Alert>
      {indexes.data.map((index) => <Index key={index.id} index={index} />)}
    </div>
  );
}

/** /system/search-indexes: search index versions and their newest sync (TASK-013, store E11-T08; read-only). */
export function SearchIndexesPage() {
  const can = useCanReadSearch();
  return can ? <Status /> : <OpsNotice title="Search index status is not available to you" what="Viewing the search indexes needs the search read permission." />;
}

export default SearchIndexesPage;
