import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { isApiRequestError } from '@common/api/api-error.js';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import {
  Alert,
  Button,
  ConfirmDialog,
  DataTable,
  DateText,
  Drawer,
  EmptyState,
  FilterBar,
  FormErrorSummary,
  Pagination,
  SearchInput,
  TextInput,
  useNotify,
  useUrlFilters,
} from '@common/components/ui';
import { RequireStore } from '@features/storeconfig';
import { WriteError } from '../components/WriteError.jsx';
import { useCatalogAccess } from '../hooks/useCatalogAccess.js';
import { useCollections, useDeleteCollection, useSaveCollection } from '../hooks/useCatalog.js';
import { collectionBody, toCollectionDraft, validateCollection } from '../utils/category-tree.js';
import { describeFailure, FORM_ERROR_KINDS, mapFieldErrors, STALL_READ_ONLY, toSummary } from '../utils/catalog-copy.js';

const LIMIT = 20;
const ids = { title: 'collection-title', handle: 'collection-handle' };
const labels = { title: 'Title', handle: 'Handle' };

function CollectionDrawer({ storeId, collection, onClose }) {
  const [draft, setDraft] = useState(() => toCollectionDraft(collection));
  const [clientErrors, setClientErrors] = useState(null);
  const save = useSaveCollection(storeId);
  const { notify } = useNotify();
  const body = collectionBody(collection, draft);
  const serverError = isApiRequestError(save.error) ? save.error : null;
  const formError = serverError && FORM_ERROR_KINDS.has(serverError.kind) ? serverError : null;
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: mapFieldErrors(formError) }, [formError]);
  const errorFor = (key) => clientErrors?.fieldErrors[key] ?? summaryError?.fieldErrors[key];
  const set = (key) => (event) => setDraft((d) => ({ ...d, [key]: event.target.value }));
  const pending = save.isPending;

  const submit = (event) => {
    event.preventDefault();
    if (!body) return;
    const errors = validateCollection(draft, collection);
    if (Object.keys(errors).length) return setClientErrors(toSummary(errors));
    setClientErrors(null);
    save.mutate(
      { collectionId: collection?.id, body },
      {
        onSuccess: (saved) => {
          notify({ tone: 'success', title: collection ? 'Collection saved' : 'Collection created', body: saved.title });
          onClose();
        },
      },
    );
    return undefined;
  };

  return (
    <Drawer open title={collection ? `Edit ${collection.title}` : 'New collection'} onClose={() => !pending && onClose()}>
      <form className="stack" onSubmit={submit} noValidate aria-label={collection ? 'Edit collection' : 'New collection'}>
        {serverError && !formError && <WriteError error={serverError} />}
        <FormErrorSummary error={clientErrors ?? summaryError} fieldIds={ids} labels={labels} />
        <fieldset className="stack fieldset--plain" disabled={pending}>
          <legend className="visually-hidden">Collection</legend>
          <TextInput id={ids.title} label="Title" required maxLength={255} value={draft.title} onChange={set('title')} error={errorFor('title')} data-autofocus />
          <TextInput
            id={ids.handle}
            label="Handle"
            required={Boolean(collection)}
            maxLength={255}
            value={draft.handle}
            onChange={set('handle')}
            error={errorFor('handle')}
            help={collection ? undefined : 'Leave empty to make one from the title.'}
            spellCheck={false}
            autoComplete="off"
          />
        </fieldset>
        <div className="inline">
          <Button type="submit" variant="primary" icon="content-save-outline" pending={pending} pendingLabel="Saving…" disabled={!body}>
            {collection ? 'Save collection' : 'Create collection'}
          </Button>
          <Button disabled={pending} onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Drawer>
  );
}

function CollectionList({ storeId }) {
  // Collections are always shared: a market stall changes them only with the platform code (TASK-026).
  const { canManageCatalog, canManageSharedCatalog: canManage } = useCatalogAccess();
  const stallRefused = canManageCatalog && !canManage;
  const { filters, setFilters, reset } = useUrlFilters({ q: '', page: '0' });
  const page = Number(filters.page) || 0;
  const collections = useCollections(storeId, { q: filters.q, page, limit: LIMIT });
  const remove = useDeleteCollection(storeId);
  const { notify } = useNotify();
  const [editing, setEditing] = useState(null); // { id } or { id: null }
  const [deletingId, setDeletingId] = useState(null);

  const rows = collections.data?.rows ?? [];
  const editingCollection = editing?.id ? rows.find((c) => c.id === editing.id) : null;
  const deleting = deletingId && rows.find((c) => c.id === deletingId);
  const active = filters.q ? [{ key: 'q', label: `Search: ${filters.q}`, onRemove: () => setFilters({ q: '' }) }] : [];

  return (
    <div className="stack">
      {canManage && (
        <PageActions>
          <Button variant="primary" icon="plus" onClick={() => setEditing({ id: null })}>New collection</Button>
        </PageActions>
      )}
      {!canManage && (
        <Alert tone="info" title="View only.">
          {stallRefused ? STALL_READ_ONLY.collections : 'Changing collections needs the catalog management permission. Store owners have it.'}
        </Alert>
      )}
      <FilterBar label="Collection filters" active={active} onClearAll={reset}>
        <SearchInput label="Search" placeholder="Title or handle" value={filters.q} onChange={(text) => setFilters({ q: text.slice(0, 100) }, { replace: true })} />
      </FilterBar>
      <DataTable
        caption="Collections (shared by every store)"
        columns={[
          { id: 'title', header: 'Collection', rowHeader: true, cell: (c) => <strong>{c.title}</strong> },
          { id: 'handle', header: 'Handle', cell: (c) => <code className="text-mono">{c.handle}</code> },
          { id: 'products', header: 'Products', cell: (c) => <Link to={`/catalog/products?collectionId=${encodeURIComponent(c.id)}`}>View products</Link> },
          { id: 'updated', header: 'Updated', cell: (c) => <DateText value={c.updatedAt} /> },
        ]}
        rows={rows}
        getRowLabel={(c) => `collection ${c.title}`}
        loading={collections.isFetching}
        error={collections.error}
        onRetry={() => collections.refetch()}
        rowActions={
          canManage
            ? (c) => [
                { id: 'edit', label: 'Edit', icon: 'pencil-outline', onSelect: () => setEditing({ id: c.id }) },
                { id: 'delete', label: 'Delete', icon: 'delete-outline', tone: 'danger', onSelect: () => setDeletingId(c.id) },
              ]
            : undefined
        }
        empty={
          <EmptyState
            title={active.length ? 'No collections match' : 'No collections yet'}
            actions={active.length ? <Button onClick={reset}>Clear search</Button> : canManage ? <Button onClick={() => setEditing({ id: null })}>New collection</Button> : null}
          >
            <p className="text-muted">A collection groups products for merchandising; a product belongs to at most one.</p>
          </EmptyState>
        }
      />
      {collections.data && collections.data.total > 0 && (
        <Pagination label="Collection pages" page={page} limit={LIMIT} total={collections.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />
      )}
      {editing && (editing.id === null || editingCollection) && (
        <CollectionDrawer key={editing.id ?? 'new'} storeId={storeId} collection={editingCollection} onClose={() => setEditing(null)} />
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Delete ${deleting?.title ?? 'collection'}?`}
        confirmLabel="Delete collection"
        pendingLabel="Deleting…"
        pending={remove.isPending}
        onCancel={() => setDeletingId(null)}
        onConfirm={() =>
          remove.mutate(
            { collectionId: deletingId },
            {
              onSuccess: () => notify({ tone: 'success', title: 'Collection deleted', body: deleting.title }),
              onError: (error) => notify({ tone: 'danger', title: 'Collection not deleted', body: describeFailure(error) }),
              onSettled: () => setDeletingId(null),
            },
          )
        }
      >
        Its products stay in the catalog without a collection, in every store.
      </ConfirmDialog>
    </div>
  );
}

/** /catalog/collections (TASK-007, backend E04-T08 S2). */
export function CollectionsPage() {
  return <RequireStore>{(storeId) => <CollectionList key={storeId} storeId={storeId} />}</RequireStore>;
}

export default CollectionsPage;
