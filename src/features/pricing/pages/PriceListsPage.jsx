import { Link } from 'react-router';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { Button, DataTable, DateText, EmptyState, FilterBar, LinkButton, Pagination, Select, StatusBadge, useUrlFilters } from '@common/components/ui';
import { RequireStore } from '@features/storeconfig';
import { AccessNotice } from '../components/AccessNotice.jsx';
import { usePricingAccess } from '../hooks/usePricingAccess.js';
import { usePriceLists } from '../hooks/usePricing.js';
import { Codes, PRICE_LIST_STATUS, PRICE_LIST_STATUS_OPTIONS, PRICE_LIST_TYPE } from '../utils/pricing-copy.js';

const LIMIT = 20;
const DEFAULTS = { status: '', page: '0' };

function Window({ list }) {
  if (!list.startsAt && !list.endsAt) return <span className="text-muted">Always</span>;
  return (
    <span>
      {list.startsAt ? <DateText value={list.startsAt} /> : 'Any time'} – {list.endsAt ? <DateText value={list.endsAt} /> : 'no end'}
    </span>
  );
}

function PriceListTable({ storeId }) {
  const { filters, setFilters, reset } = useUrlFilters(DEFAULTS);
  const page = Number(filters.page) || 0;
  const lists = usePriceLists(storeId, { status: filters.status, page, limit: LIMIT });
  const active = [filters.status && { key: 'status', label: `Status: ${PRICE_LIST_STATUS[filters.status]?.label ?? filters.status}`, onRemove: () => setFilters({ status: '' }) }].filter(Boolean);

  return (
    <div className="stack">
      <PageActions>
        <LinkButton to="/pricing/price-lists/new" variant="primary" icon="plus">New price list</LinkButton>
      </PageActions>
      <p className="text-muted">Price lists are shared by every store. An active list applies when its rules and window match; to switch one off, set it to draft.</p>
      <FilterBar label="Price list filters" active={active} onClearAll={reset}>
        <Select label="Status" value={filters.status} onChange={(e) => setFilters({ status: e.target.value })} options={[{ value: '', label: 'Any status' }, ...PRICE_LIST_STATUS_OPTIONS]} />
      </FilterBar>
      <DataTable
        caption="Price lists (shared by every store)"
        columns={[
          { id: 'title', header: 'Price list', rowHeader: true, cell: (l) => <Link to={`/pricing/price-lists/${encodeURIComponent(l.id)}`}>{l.title}</Link> },
          { id: 'type', header: 'Type', cell: (l) => PRICE_LIST_TYPE[l.type]?.label ?? l.type },
          { id: 'status', header: 'Status', cell: (l) => <StatusBadge status={l.status} map={PRICE_LIST_STATUS} /> },
          { id: 'window', header: 'Window', cell: (l) => <Window list={l} /> },
          { id: 'rules', header: 'Rules', align: 'end', cell: (l) => l.rulesCount },
          { id: 'updated', header: 'Updated', cell: (l) => <DateText value={l.updatedAt} /> },
        ]}
        rows={lists.data?.rows ?? []}
        getRowLabel={(l) => `price list ${l.title}`}
        loading={lists.isFetching}
        error={lists.error}
        onRetry={() => lists.refetch()}
        empty={
          <EmptyState title={active.length ? 'No price lists match this filter' : 'No price lists yet'} actions={active.length ? <Button onClick={reset}>Clear filter</Button> : <LinkButton to="/pricing/price-lists/new">New price list</LinkButton>}>
            <p className="text-muted">{active.length ? 'Clear the filter to see every price list.' : 'Create a price list, then add prices to it.'}</p>
          </EmptyState>
        }
      />
      {lists.data && lists.data.total > 0 && <Pagination label="Price list pages" page={page} limit={LIMIT} total={lists.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />}
    </div>
  );
}

function Gate({ storeId }) {
  const access = usePricingAccess();
  if (!access.canManagePriceLists) {
    return <AccessNotice what="Price lists" code={Codes.PRICING_MANAGE} platformCode={Codes.PLATFORM_PRICING_MANAGE} isMarketStall={access.isMarketStall} hasCode={access.hasPricingCode} />;
  }
  return <PriceListTable storeId={storeId} />;
}

/** /pricing/price-lists: the shared price lists (TASK-008 slice 2, backend E05-T11). Needs pricing.manage. */
export function PriceListsPage() {
  return <RequireStore>{(storeId) => <Gate key={storeId} storeId={storeId} />}</RequireStore>;
}

export default PriceListsPage;
