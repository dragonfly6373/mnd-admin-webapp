import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { PageActions, usePageTitle } from '@common/components/layout/PageChrome.jsx';
import {
  Alert,
  Badge,
  Button,
  Combobox,
  ConfirmDialog,
  DataTable,
  DateText,
  Dialog,
  EmptyState,
  ErrorState,
  FilterBar,
  LinkButton,
  LoadingState,
  Pagination,
  SearchInput,
  TextInput,
  useNotify,
  useUrlFilters,
} from '@common/components/ui';
import { AccessDeniedPage } from '@features/iam';
import { RequireStore } from '@features/storeconfig';
import { useAddGroupMember, useCustomerGroups, useGroupMembers, useRemoveGroupMember } from '../hooks/useCustomerGroups.js';
import { useCustomerAccess, useCustomers } from '../hooks/useCustomers.js';
import { ACCOUNT_LABEL, CUSTOMER_ID_MAX, customerName, describeGroupFailure, normalizeSearch, SEARCH_MIN, searchToSend } from '../utils/customer-copy.js';

const LIMIT = 20;
const ID_FIELD = 'group-member-id';

/**
 * Add one customer by ID. With `customer.read`, a search over the store's customers fills the ID in. The search only
 * finds customers already related to the store (an order or a group here); anyone else is added by exact ID, and the
 * backend accepts any active customer.
 */
function AddMemberDialog({ storeId, group, canRead, canReadContact, onClose }) {
  const [customerId, setCustomerId] = useState('');
  const [picked, setPicked] = useState(null); // { id, name } chosen from the search
  const [search, setSearch] = useState('');
  const [clientError, setClientError] = useState(null);
  const q = searchToSend(normalizeSearch(search));
  const found = useCustomers(storeId, { q, page: 0, limit: 10 }, { enabled: canRead && Boolean(q) });
  const options = q ? (found.data?.rows ?? []).map((c) => ({ value: c.id, label: `${customerName(c)} (${c.id})`, name: customerName(c) })) : [];
  const add = useAddGroupMember(group.id);
  const { notify } = useNotify();
  const pending = add.isPending;
  const trimmed = customerId.trim();
  const fieldError = clientError ?? (add.error?.kind === 'validation' ? describeGroupFailure(add.error) : undefined);
  const pickedName = picked && picked.id === trimmed ? picked.name : null;

  const submit = (event) => {
    event.preventDefault();
    if (!trimmed) return setClientError('Enter a customer ID, or find the customer by name.');
    setClientError(null);
    add.mutate(
      { customerId: trimmed },
      {
        onSuccess: () => {
          notify({ tone: 'success', title: `Added to ${group.name}`, body: pickedName ?? trimmed });
          onClose();
        },
      },
    );
    return undefined;
  };

  return (
    <Dialog open title={`Add a customer to ${group.name}`} onClose={() => !pending && onClose()}>
      <form className="stack" onSubmit={submit} noValidate aria-label="Add a customer">
        {add.error && add.error.kind !== 'validation' && (
          <Alert tone="danger" title="The customer was not added.">{describeGroupFailure(add.error)}</Alert>
        )}
        <fieldset className="stack fieldset--plain" disabled={pending}>
          <legend className="visually-hidden">Customer</legend>
          {canRead && (
            <Combobox
              label="Find a customer"
              options={options}
              value={null}
              onChange={(id) => {
                if (!id) return;
                setCustomerId(id);
                setPicked({ id, name: options.find((o) => o.value === id)?.name ?? id });
                setClientError(null);
              }}
              onInputChange={setSearch}
              filter={false}
              loading={found.isFetching}
              placeholder={canReadContact ? 'Name, company, ID or email' : 'Name, company or ID'}
              help={`Finds customers who ordered here or are in one of this store's groups. At least ${SEARCH_MIN} characters.`}
              autoFocus
              emptyText={!q ? `Type at least ${SEARCH_MIN} characters` : found.isError ? 'Customers could not be loaded' : 'No matching customers'}
            />
          )}
          <TextInput
            id={ID_FIELD}
            label="Customer ID"
            required
            maxLength={CUSTOMER_ID_MAX}
            value={customerId}
            onChange={(e) => {
              setCustomerId(e.target.value);
              setClientError(null);
            }}
            error={fieldError}
            help={pickedName ? `Selected: ${pickedName}` : canRead ? 'Filled in when you pick a customer above. A customer new to this store is added by exact ID.' : 'The exact customer ID.'}
            spellCheck={false}
            autoComplete="off"
            data-autofocus={canRead ? undefined : true}
          />
        </fieldset>
        <div className="inline">
          <Button type="submit" variant="primary" icon="plus" pending={pending} pendingLabel="Adding…">Add to group</Button>
          <Button disabled={pending} onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Dialog>
  );
}

/**
 * Members with names come from the customer list filtered by the group: the backend's `groupId` filter and the
 * member endpoint return the same set (active membership, customer and group not deleted). Without `customer.read`
 * the list is not reachable, so members are the member endpoint's IDs, paged here.
 */
function useMemberRows(storeId, groupId, { canRead, q, page }) {
  const named = useCustomers(storeId, { q: searchToSend(q), groupId, page, limit: LIMIT }, { enabled: canRead });
  const ids = useGroupMembers(groupId, { enabled: !canRead });
  if (canRead) {
    return { query: named, rows: named.data?.rows ?? [], total: named.data?.total ?? 0 };
  }
  const all = ids.data ?? [];
  return { query: ids, rows: all.slice(page * LIMIT, (page + 1) * LIMIT).map((m) => ({ id: m.customerId })), total: all.length };
}

function GroupMembers({ storeId, group }) {
  const { canRead, canReadContact } = useCustomerAccess();
  const { filters, setFilters, reset } = useUrlFilters({ q: '', page: '0' });
  const page = Number(filters.page) || 0;
  const { query, rows, total } = useMemberRows(storeId, group.id, { canRead, q: filters.q, page });
  const remove = useRemoveGroupMember(group.id);
  const { notify } = useNotify();
  const [adding, setAdding] = useState(false);
  const [removingId, setRemovingId] = useState(null);
  const removing = removingId && rows.find((c) => c.id === removingId);
  const label = (c) => (canRead ? customerName(c) : c.id);
  const active = filters.q ? [{ key: 'q', label: `Search: ${filters.q}`, onRemove: () => setFilters({ q: '' }) }] : [];

  const columns = canRead
    ? [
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
        { id: 'added', header: 'Customer since', cell: (c) => <DateText value={c.createdAt} dateStyle="medium" /> },
      ]
    : [{ id: 'customer', header: 'Customer ID', rowHeader: true, cell: (c) => <code className="text-mono">{c.id}</code> }];

  const confirmRemove = () =>
    remove.mutate(
      { customerId: removingId },
      {
        onSuccess: () => {
          notify({ tone: 'success', title: `Removed from ${group.name}`, body: label(removing) });
          if (rows.length === 1 && page > 0) setFilters({ page: String(page - 1) });
        },
        onError: (error) => notify({ tone: 'danger', title: 'Customer not removed', body: describeGroupFailure(error) }),
        onSettled: () => setRemovingId(null),
      },
    );

  return (
    <div className="stack">
      <PageActions>
        <Button variant="primary" icon="plus" onClick={() => setAdding(true)}>Add customer</Button>
      </PageActions>
      <p className="text-muted">
        Created <DateText value={group.createdAt} dateStyle="medium" />. Group prices and promotions for this group apply to its members.
      </p>
      {!canRead && (
        <Alert tone="info" title="Members are shown by customer ID.">
          Names need the customer read permission in this store.
        </Alert>
      )}
      {canRead && (
        <FilterBar label="Member filters" active={active} onClearAll={reset}>
          <SearchInput
            label="Find a member"
            placeholder={canReadContact ? 'Name, company, ID or email' : 'Name, company or ID'}
            help={`Names and companies match from the start, IDs exactly. At least ${SEARCH_MIN} characters.`}
            value={filters.q}
            onChange={(text) => setFilters({ q: normalizeSearch(text) }, { replace: true })}
          />
        </FilterBar>
      )}
      <DataTable
        caption={`Members of ${group.name}`}
        columns={columns}
        rows={rows}
        getRowLabel={(c) => `customer ${label(c)}`}
        loading={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        rowActions={(c) => [{ id: 'remove', label: 'Remove from group', icon: 'delete-outline', tone: 'danger', onSelect: () => setRemovingId(c.id) }]}
        empty={
          <EmptyState
            title={active.length ? 'No members match' : 'No members yet'}
            actions={active.length ? <Button onClick={reset}>Clear search</Button> : <Button onClick={() => setAdding(true)}>Add customer</Button>}
          >
            <p className="text-muted">{active.length ? 'Names match from their first letters; IDs must be complete.' : 'Add customers to give them this group’s prices and promotions.'}</p>
          </EmptyState>
        }
      />
      {total > 0 && <Pagination label="Member pages" page={page} limit={LIMIT} total={total} onPageChange={(next) => setFilters({ page: String(next) })} />}
      {adding && <AddMemberDialog storeId={storeId} group={group} canRead={canRead} canReadContact={canReadContact} onClose={() => setAdding(false)} />}
      <ConfirmDialog
        open={Boolean(removing)}
        title={`Remove ${removing ? label(removing) : 'customer'} from ${group.name}?`}
        confirmLabel="Remove from group"
        pendingLabel="Removing…"
        pending={remove.isPending}
        onCancel={() => setRemovingId(null)}
        onConfirm={confirmRemove}
      >
        The customer loses this group’s prices and promotions. Their account and orders are not changed.
      </ConfirmDialog>
    </div>
  );
}

function GroupDetail({ storeId, groupId }) {
  const groups = useCustomerGroups(storeId);
  const group = groups.data?.find((g) => g.id === groupId) ?? null;
  usePageTitle(group?.name ?? null);
  if (groups.isPending) return <LoadingState label="Loading the group…" />;
  if (groups.error?.kind === 'forbidden') return <AccessDeniedPage />;
  if (groups.error) return <ErrorState error={groups.error} onRetry={() => groups.refetch()} />;
  if (!group) {
    // Not one of this store's active groups: deleted, another store's, or a wrong link.
    return (
      <EmptyState title="Group not found" actions={<LinkButton to="/customers/groups">Back to customer groups</LinkButton>}>
        <p className="text-muted">The group does not belong to this store, or it was deleted.</p>
      </EmptyState>
    );
  }
  return <GroupMembers storeId={storeId} group={group} />;
}

/** /customers/groups/:groupId: one group's members, add and remove (TASK-010, backend E06-T07). */
export function CustomerGroupPage() {
  const { groupId } = useParams();
  return <RequireStore>{(storeId) => <GroupDetail key={`${storeId}:${groupId}`} storeId={storeId} groupId={groupId} />}</RequireStore>;
}

export default CustomerGroupPage;
