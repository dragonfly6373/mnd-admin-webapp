import { Link } from 'react-router';
import {
  Badge,
  Button,
  DataTable,
  DateRangeField,
  DateText,
  EmptyState,
  FilterBar,
  Pagination,
  SearchInput,
  Select,
  SavedViewControls, useUrlFilters,
} from '@common/components/ui';
import { pickFilters, useApplySavedFilters } from '@common/hooks/useSavedFilterKeys.js';
import { createdRange } from '@common/utils/date-range.js';
import { formatDate } from '@common/utils/format.js';
import { RequireStore } from '@features/storeconfig';
import { useCustomerAccess, useCustomers } from '../hooks/useCustomers.js';
import { accountFilter, ACCOUNT_LABEL, ACCOUNT_OPTIONS, customerName, normalizeSearch, RELATION_OPTIONS, SEARCH_MIN, searchToSend } from '../utils/customer-copy.js';

const LIMIT = 20;
const SAVED_KEYS = ['relation', 'hasAccount'];
// `groupId` has no control of its own: a customer's group links here with it (the group list needs another code).
const DEFAULTS = { q: '', relation: '', hasAccount: '', groupId: '', from: '', to: '', page: '0' };
const dayLabel = (day) => formatDate(`${day}T00:00:00`);
const none = <span className="text-muted">None</span>;
const date = (value) => (value ? <DateText value={value} dateStyle="medium" /> : none);
const labelOf = (options, value) => options.find((o) => o.value === value)?.label ?? value;

function CustomerList({ storeId }) {
  const { canReadContact } = useCustomerAccess();
  const { filters, setFilters, reset, isDefault } = useUrlFilters(DEFAULTS);
  const applyView = useApplySavedFilters(setFilters, SAVED_KEYS);
  const page = Number(filters.page) || 0;
  const { q, relation, hasAccount, groupId, from, to } = filters;
  const customers = useCustomers(storeId, {
    q: searchToSend(q),
    relation,
    hasAccount: accountFilter(hasAccount),
    groupId,
    ...createdRange(from, to),
    page,
    limit: LIMIT,
  });
  const rows = customers.data?.rows ?? [];
  const groupName = rows.flatMap((c) => c.groups ?? []).find((g) => g.id === groupId)?.name ?? groupId;
  const unknownGroup = groupId && customers.error?.kind === 'not-found';

  const range = from && to ? `${dayLabel(from)} – ${dayLabel(to)}` : from ? `from ${dayLabel(from)}` : to ? `until ${dayLabel(to)}` : '';
  const active = [
    q && { key: 'q', label: `Search: ${q}`, onRemove: () => setFilters({ q: '' }) },
    relation && { key: 'relation', label: labelOf(RELATION_OPTIONS, relation), onRemove: () => setFilters({ relation: '' }) },
    hasAccount && { key: 'hasAccount', label: labelOf(ACCOUNT_OPTIONS, hasAccount), onRemove: () => setFilters({ hasAccount: '' }) },
    groupId && { key: 'groupId', label: `Group: ${groupName}`, onRemove: () => setFilters({ groupId: '' }) },
    range && { key: 'created', label: `Added: ${range}`, onRemove: () => setFilters({ from: '', to: '' }) },
  ].filter(Boolean);

  return (
    <div className="stack">
      <p className="text-muted">Customers who have ordered in this store or belong to one of its groups.</p>
      <SavedViewControls entity="customers" current={pickFilters(filters, SAVED_KEYS)} isDefault={isDefault} onApply={applyView} />
      <FilterBar label="Customer filters" active={active} onClearAll={reset}>
        <SearchInput
          label="Find a customer"
          placeholder={canReadContact ? 'Name, company, ID or email' : 'Name, company or ID'}
          help={`Names and companies match from the start, IDs${canReadContact ? ' and emails' : ''} exactly. At least ${SEARCH_MIN} characters.`}
          value={q}
          onChange={(text) => setFilters({ q: normalizeSearch(text) }, { replace: true })}
        />
        <Select label="Relation" value={relation} onChange={(e) => setFilters({ relation: e.target.value })} options={RELATION_OPTIONS} />
        <Select label="Account" value={hasAccount} onChange={(e) => setFilters({ hasAccount: e.target.value })} options={ACCOUNT_OPTIONS} />
        <DateRangeField legend="Added" from={from} to={to} onChange={(next) => setFilters({ from: next.from, to: next.to })} />
      </FilterBar>
      {unknownGroup ? (
        <EmptyState title="Group not found" actions={<Button onClick={() => setFilters({ groupId: '' })}>Show all customers</Button>}>
          <p className="text-muted">The group does not belong to this store, or it was deleted.</p>
        </EmptyState>
      ) : (
        <DataTable
          caption={`Customers of store ${storeId}`}
          columns={[
            {
              id: 'customer',
              header: 'Customer',
              rowHeader: true,
              cell: (c) => (
                <div className="stack stack--tight">
                  <Link to={`/customers/${encodeURIComponent(c.id)}`}>{customerName(c)}</Link>
                  {c.companyName && customerName(c) !== c.companyName && <p className="text-small text-muted">{c.companyName}</p>}
                </div>
              ),
            },
            { id: 'account', header: 'Account', cell: (c) => <Badge tone={c.hasAccount ? 'info' : 'neutral'}>{ACCOUNT_LABEL[c.hasAccount]}</Badge> },
            { id: 'groups', header: 'Groups', cell: (c) => (c.groups?.length ? c.groups.map((g) => g.name).join(', ') : none) },
            { id: 'lastOrder', header: 'Last order', cell: (c) => date(c.lastOrderAt) },
            { id: 'added', header: 'Added', cell: (c) => date(c.createdAt) },
          ]}
          rows={rows}
          getRowLabel={(c) => `customer ${customerName(c)}`}
          loading={customers.isFetching}
          error={customers.error}
          onRetry={() => customers.refetch()}
          empty={
            <EmptyState title={active.length ? 'No customers match these filters' : 'No customers yet'} actions={active.length ? <Button onClick={reset}>Clear filters</Button> : null}>
              <p className="text-muted">
                {active.length
                  ? 'Names match from their first letters; IDs must be complete. Clear the filters to see every customer.'
                  : 'Customers appear here once they order in this store or join one of its groups.'}
              </p>
            </EmptyState>
          }
        />
      )}
      {!unknownGroup && customers.data && customers.data.total > 0 && (
        <Pagination label="Customer pages" page={page} limit={LIMIT} total={customers.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />
      )}
    </div>
  );
}

/** /customers: the current store's related customers, newest first (TASK-010, backend E06-T12). Read only. */
export function CustomersPage() {
  return <RequireStore>{(storeId) => <CustomerList key={storeId} storeId={storeId} />}</RequireStore>;
}

export default CustomersPage;
