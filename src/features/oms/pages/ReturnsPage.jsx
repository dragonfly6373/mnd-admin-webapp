import { Link } from 'react-router';
import { Button, DataTable, DateText, EmptyState, FilterBar, MoneyText, Pagination, Select, StatusBadge, SavedViewControls, useUrlFilters } from '@common/components/ui';
import { pickFilters, useApplySavedFilters } from '@common/hooks/useSavedFilterKeys.js';
import { RequireStore } from '@features/storeconfig';
import { useReturns } from '../hooks/useReturns.js';
import { optionsOf } from '../utils/order-copy.js';
import { RETURN_STATUS } from '../utils/return-copy.js';

const LIMIT = 20;
const SAVED_KEYS = ['status'];
const DEFAULTS = { status: '', page: '0' };
const code = (value) => (value ? <code className="text-mono">{value}</code> : <span className="text-muted">None</span>);

function ReturnList({ storeId }) {
  const { filters, setFilters, reset, isDefault } = useUrlFilters(DEFAULTS);
  const applyView = useApplySavedFilters(setFilters, SAVED_KEYS);
  const page = Number(filters.page) || 0;
  const status = RETURN_STATUS[filters.status] ? filters.status : '';
  const returns = useReturns(storeId, { status, page, limit: LIMIT });
  const active = [status && { key: 'status', label: `Status: ${RETURN_STATUS[status].label}`, onRemove: () => setFilters({ status: '' }) }].filter(Boolean);

  return (
    <div className="stack">
      <SavedViewControls entity="returns" current={pickFilters(filters, SAVED_KEYS)} isDefault={isDefault} onApply={applyView} />
      <FilterBar label="Return filters" active={active} onClearAll={reset}>
        <Select label="Status" value={status} onChange={(e) => setFilters({ status: e.target.value })} options={[{ value: '', label: 'Any status' }, ...optionsOf(RETURN_STATUS)]} />
      </FilterBar>
      <DataTable
        caption={`Returns for store ${storeId}`}
        columns={[
          {
            id: 'return',
            header: 'Return',
            rowHeader: true,
            cell: (r) => (
              <div className="stack stack--tight">
                <Link to={`/returns/${encodeURIComponent(r.id)}`}>{code(r.id)}</Link>
                <p className="text-small text-muted">{r.items?.length ?? 0} {(r.items?.length ?? 0) === 1 ? 'line' : 'lines'}</p>
              </div>
            ),
          },
          { id: 'order', header: 'Order', cell: (r) => (r.displayId ? `#${r.displayId}` : code(r.orderId)) },
          { id: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.status} map={RETURN_STATUS} /> },
          { id: 'refund', header: 'Refunded so far', align: 'end', cell: (r) => <MoneyText amount={r.refundAmount ?? 0} currency="VND" /> },
          { id: 'requested', header: 'Requested', cell: (r) => <DateText value={r.requestedAt} dateStyle="medium" timeStyle="short" /> },
        ]}
        rows={returns.data?.rows ?? []}
        getRowLabel={(r) => `return ${r.id}`}
        loading={returns.isFetching}
        error={returns.error}
        onRetry={() => returns.refetch()}
        empty={
          <EmptyState title={active.length ? 'No returns match this filter' : 'No returns yet'} actions={active.length ? <Button onClick={reset}>Clear filters</Button> : null}>
            <p className="text-muted">{active.length ? 'Clear the filter to see every return.' : 'Returns appear here when a buyer asks to return a delivered order.'}</p>
          </EmptyState>
        }
      />
      {returns.data && returns.data.total > 0 && (
        <Pagination label="Return pages" page={page} limit={LIMIT} total={returns.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />
      )}
    </div>
  );
}

/** /returns: one store's returns, newest first (TASK-038, backend order returns routes). */
export function ReturnsPage() {
  return <RequireStore>{(storeId) => <ReturnList key={storeId} storeId={storeId} />}</RequireStore>;
}

export default ReturnsPage;
