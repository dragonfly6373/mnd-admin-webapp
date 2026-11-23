import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { isApiRequestError } from '@common/api/api-error.js';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { Button, DataTable, DateText, Dialog, EmptyState, ErrorState, FormErrorSummary, TextInput, useNotify } from '@common/components/ui';
import { RequireStore } from '@features/storeconfig';
import { useCreateGroup, useCustomerGroups } from '../hooks/useCustomerGroups.js';
import { GROUP_NAME_MAX } from '../utils/customer-copy.js';

const NAME_ID = 'customer-group-name';
const FORM_KINDS = new Set(['validation', 'conflict']);

/** New group: a name, unique among the store's active groups (409 otherwise, shown on the field). */
function CreateGroupDialog({ storeId, onClose }) {
  const [name, setName] = useState('');
  const [clientError, setClientError] = useState(null);
  const create = useCreateGroup(storeId);
  const { notify } = useNotify();
  const pending = create.isPending;
  const serverError = isApiRequestError(create.error) ? create.error : null;
  const formError = serverError && FORM_KINDS.has(serverError.kind) ? serverError : null;
  // A 409 (name taken) carries no field path; it belongs to the name field.
  const summary = useMemo(() => {
    if (clientError) return { formErrors: [], fieldErrors: { name: [clientError] } };
    if (!formError) return null;
    if (formError.kind === 'conflict') return { formErrors: [], fieldErrors: { name: [formError.message] } };
    return { formErrors: formError.formErrors, fieldErrors: { name: formError.fieldErrors.name ?? [] } };
  }, [clientError, formError]);

  const submit = (event) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return setClientError('Enter a name for the group.');
    setClientError(null);
    create.mutate(
      { name: trimmed },
      {
        onSuccess: (group) => {
          notify({ tone: 'success', title: 'Group created', body: group?.name ?? trimmed });
          onClose();
        },
      },
    );
    return undefined;
  };

  return (
    <Dialog open title="New customer group" onClose={() => !pending && onClose()}>
      <form className="stack" onSubmit={submit} noValidate aria-label="New customer group">
        {serverError && !formError && <ErrorState error={serverError} />}
        <FormErrorSummary error={summary} fieldIds={{ name: NAME_ID }} labels={{ name: 'Name' }} />
        <TextInput
          id={NAME_ID}
          label="Name"
          required
          maxLength={GROUP_NAME_MAX}
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={summary?.fieldErrors.name?.length ? summary.fieldErrors.name : undefined}
          help="Shown only to staff. Group prices and promotions can target the group."
          disabled={pending}
          autoComplete="off"
          data-autofocus
        />
        <div className="inline">
          <Button type="submit" variant="primary" icon="plus" pending={pending} pendingLabel="Creating…">Create group</Button>
          <Button disabled={pending} onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Dialog>
  );
}

function GroupList({ storeId }) {
  const groups = useCustomerGroups(storeId);
  const [creating, setCreating] = useState(false);
  const rows = groups.data ?? [];
  const groupLink = (g) => `/customers/groups/${encodeURIComponent(g.id)}`;

  return (
    <div className="stack">
      <PageActions>
        <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>New group</Button>
      </PageActions>
      <p className="text-muted">Groups sort this store&apos;s customers for group prices and promotions. Open a group to see and change its members.</p>
      <DataTable
        caption={`Customer groups of store ${storeId}`}
        columns={[
          { id: 'name', header: 'Group', rowHeader: true, cell: (g) => <Link to={groupLink(g)}>{g.name}</Link> },
          { id: 'created', header: 'Created', cell: (g) => <DateText value={g.createdAt} dateStyle="medium" /> },
        ]}
        rows={rows}
        getRowLabel={(g) => `group ${g.name}`}
        loading={groups.isFetching}
        error={groups.error}
        onRetry={() => groups.refetch()}
        empty={
          <EmptyState title="No customer groups yet" actions={<Button onClick={() => setCreating(true)}>New group</Button>}>
            <p className="text-muted">Create a group, then add customers to it.</p>
          </EmptyState>
        }
      />
      {creating && <CreateGroupDialog storeId={storeId} onClose={() => setCreating(false)} />}
    </div>
  );
}

/** /customers/groups: the current store's active groups (TASK-010, backend E06-T07). Needs customer.groups.manage. */
export function CustomerGroupsPage() {
  return <RequireStore>{(storeId) => <GroupList key={storeId} storeId={storeId} />}</RequireStore>;
}

export default CustomerGroupsPage;
