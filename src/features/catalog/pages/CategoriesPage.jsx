import { useState } from 'react';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { Alert, Badge, Button, Card, ConfirmDialog, DateText, EmptyState, ErrorState, KeyValueList, LoadingState, TreeView, useNotify } from '@common/components/ui';
import { AccessDeniedPage } from '@features/iam';
import { RequireStore } from '@features/storeconfig';
import { CategoryDrawer } from '../components/CategoryDrawer.jsx';
import { useCatalogAccess } from '../hooks/useCatalogAccess.js';
import { useAllCategories, useDeleteCategory } from '../hooks/useCatalog.js';
import { buildTree, MAX_DEPTH, pathLabel } from '../utils/category-tree.js';
import { describeFailure, STALL_READ_ONLY } from '../utils/catalog-copy.js';

const flags = (c) => [!c.active && 'inactive', c.internal && 'internal'].filter(Boolean);
const treeLabel = (c) => (flags(c).length ? `${c.name} (${flags(c).join(', ')})` : c.name);

function CategoryDetail({ category, categories, canManage, onEdit, onAddChild, onDelete }) {
  const hasChildren = categories.some((c) => c.parentCategoryId === category.id);
  return (
    <Card
      title={category.name}
      actions={
        canManage && (
          <div className="inline">
            <Button icon="pencil-outline" onClick={onEdit}>Edit</Button>
            {category.depth < MAX_DEPTH && <Button icon="plus" onClick={onAddChild}>Add subcategory</Button>}
            <Button variant="danger" icon="delete-outline" onClick={onDelete} disabled={hasChildren}>Delete</Button>
          </div>
        )
      }
    >
      <span className="inline">
        {category.active ? <Badge tone="success">Active</Badge> : <Badge>Inactive</Badge>}
        {category.internal && <Badge tone="info">Internal</Badge>}
      </span>
      <KeyValueList
        items={[
          { term: 'Path', value: pathLabel(categories, category) },
          { term: 'Handle', value: <code className="text-mono">{category.handle}</code> },
          { term: 'Position', value: category.rank },
          { term: 'Description', value: category.description || <span className="text-muted">None</span> },
          { term: 'Updated', value: <DateText value={category.updatedAt} /> },
        ]}
      />
      {canManage && hasChildren && <p className="field-help">Move or delete its subcategories before deleting it.</p>}
    </Card>
  );
}

function CategoryTree({ storeId }) {
  // Categories are always shared: a market stall changes them only with the platform code (TASK-026).
  const { canManageCatalog, canManageSharedCatalog: canManage } = useCatalogAccess();
  const stallRefused = canManageCatalog && !canManage;
  const categories = useAllCategories(storeId);
  const remove = useDeleteCategory(storeId);
  const { notify } = useNotify();
  const [selectedId, setSelectedId] = useState(null);
  const [editing, setEditing] = useState(null); // { id } to edit, or { id: null, parentId } to create
  const [deletingId, setDeletingId] = useState(null);

  if (categories.isPending) return <LoadingState label="Loading categories…" />;
  if (categories.error?.kind === 'forbidden') return <AccessDeniedPage />;
  if (categories.error) return <ErrorState error={categories.error} onRetry={() => categories.refetch()} />;

  const rows = categories.data.rows;
  const selected = rows.find((c) => c.id === selectedId) ?? null;
  const editingCategory = editing?.id ? rows.find((c) => c.id === editing.id) : null;
  const deleting = deletingId && rows.find((c) => c.id === deletingId);
  const nodes = buildTree(rows, treeLabel);

  return (
    <div className="stack">
      {canManage && (
        <PageActions>
          <Button variant="primary" icon="plus" onClick={() => setEditing({ id: null, parentId: '' })}>New category</Button>
        </PageActions>
      )}
      {!canManage && (
        <Alert tone="info" title="View only.">
          {stallRefused ? STALL_READ_ONLY.categories : 'Changing categories needs the catalog management permission. Store owners have it.'}
        </Alert>
      )}
      {!categories.data.complete && (
        <Alert tone="warning">Only the first {rows.length} of {categories.data.total} categories are shown.</Alert>
      )}
      {rows.length === 0 ? (
        <EmptyState title="No categories yet" actions={canManage ? <Button onClick={() => setEditing({ id: null, parentId: '' })}>New category</Button> : null}>
          <p className="text-muted">Categories group products in the storefront, in a tree up to 10 levels deep.</p>
        </EmptyState>
      ) : (
        <div className="content-grid">
          <Card title="Category tree">
            <TreeView label="Categories (shared by every store)" nodes={nodes} selected={selectedId} onSelect={setSelectedId} />
          </Card>
          {selected ? (
            <CategoryDetail
              category={selected}
              categories={rows}
              canManage={canManage}
              onEdit={() => setEditing({ id: selected.id })}
              onAddChild={() => setEditing({ id: null, parentId: selected.id })}
              onDelete={() => setDeletingId(selected.id)}
            />
          ) : (
            <Card title="Details">
              <p className="text-muted">Choose a category in the tree to see its details.</p>
            </Card>
          )}
        </div>
      )}
      {editing && (editing.id === null || editingCategory) && (
        <CategoryDrawer
          key={editing.id ?? `new:${editing.parentId}`}
          storeId={storeId}
          categories={rows}
          category={editingCategory}
          parentId={editing.parentId}
          onClose={(saved) => {
            setEditing(null);
            if (saved) setSelectedId(saved.id);
          }}
        />
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Delete ${deleting?.name ?? 'category'}?`}
        confirmLabel="Delete category"
        pendingLabel="Deleting…"
        pending={remove.isPending}
        onCancel={() => setDeletingId(null)}
        onConfirm={() =>
          remove.mutate(
            { categoryId: deletingId },
            {
              onSuccess: () => {
                notify({ tone: 'success', title: 'Category deleted', body: deleting.name });
                setSelectedId(null);
              },
              onError: (error) => notify({ tone: 'danger', title: 'Category not deleted', body: describeFailure(error) }),
              onSettled: () => setDeletingId(null),
            },
          )
        }
      >
        Its products stay in the catalog but leave this category, in every store.
      </ConfirmDialog>
    </div>
  );
}

/** /catalog/categories: the shared category tree (TASK-007, backend E04-T08 S2). */
export function CategoriesPage() {
  return <RequireStore>{(storeId) => <CategoryTree key={storeId} storeId={storeId} />}</RequireStore>;
}

export default CategoriesPage;
