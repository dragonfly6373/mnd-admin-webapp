import { useState } from 'react';
import { Badge, Button, Card, ConfirmDialog, DataTable, EmptyState, useNotify } from '@common/components/ui';
import { useDeleteVariant } from '../hooks/useCatalog.js';
import { describeFailure } from '../utils/catalog-copy.js';
import { describeSelection } from '../utils/variant-form.js';
import { RequirementsDrawer } from './RequirementsDrawer.jsx';
import { VariantDiagnosticsDrawer } from './VariantDiagnosticsDrawer.jsx';
import { VariantDrawer } from './VariantDrawer.jsx';
import { VariantPricesDrawer } from './VariantPricesDrawer.jsx';

/**
 * A product's variants, with add, edit, delete, "Check sellability" (read only, TASK-045), prices (for everyone who sees the product; the drawer explains when
 * `pricing.manage` is missing) and (with inventory.manage) its inventory items.
 */
export function VariantsCard({ storeId, product, canManage, canManageInventory, canManagePrices, ownedElsewhere = false, stallShared = false }) {
  const [editing, setEditing] = useState(null); // { id } of a variant, or { id: null } for a new one
  const [linkingId, setLinkingId] = useState(null);
  const [pricingId, setPricingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [checkingId, setCheckingId] = useState(null);
  const remove = useDeleteVariant(storeId, product.id);
  const { notify } = useNotify();

  const variants = [...product.variants].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
  const find = (id) => product.variants.find((v) => v.id === id);
  const editingVariant = editing?.id ? find(editing.id) : null;
  const linkingVariant = linkingId && find(linkingId);
  const pricingVariant = pricingId && find(pricingId);
  const deletingVariant = deletingId && find(deletingId);
  const checkingVariant = checkingId && find(checkingId);

  const actions = (v) => [
    ...(canManage ? [{ id: 'edit', label: 'Edit', icon: 'pencil-outline', onSelect: () => setEditing({ id: v.id }) }] : []),
    { id: 'prices', label: 'Prices', icon: 'tag-outline', onSelect: () => setPricingId(v.id) },
    { id: 'diagnostics', label: 'Check sellability', icon: 'check-circle-outline', onSelect: () => setCheckingId(v.id) },
    ...(canManageInventory ? [{ id: 'inventory', label: 'Inventory items', icon: 'warehouse', onSelect: () => setLinkingId(v.id) }] : []),
    ...(canManage ? [{ id: 'delete', label: 'Delete', icon: 'delete-outline', tone: 'danger', onSelect: () => setDeletingId(v.id) }] : []),
  ];

  return (
    <Card title="Variants" actions={canManage ? <Button icon="plus" onClick={() => setEditing({ id: null })}>Add variant</Button> : null}>
      <DataTable
        caption={`Variants of ${product.title}`}
        columns={[
          {
            id: 'title',
            header: 'Variant',
            rowHeader: true,
            cell: (v) => (
              <div className="stack stack--tight">
                <strong>{v.title}</strong>
                {describeSelection(product, v) && <p className="text-small text-muted">{describeSelection(product, v)}</p>}
              </div>
            ),
          },
          { id: 'sku', header: 'SKU', cell: (v) => (v.sku ? <code className="text-mono">{v.sku}</code> : <span className="text-muted">None</span>) },
          {
            id: 'inventory',
            header: 'Inventory',
            cell: (v) => (
              <span className="inline">
                {v.manageInventory ? <Badge tone="info">Tracked</Badge> : <Badge>Not tracked</Badge>}
                {v.allowBackorder && <Badge tone="warning">Backorders</Badge>}
              </span>
            ),
          },
        ]}
        rows={variants}
        getRowLabel={(v) => `variant ${v.title}`}
        rowActions={actions}
        empty={
          <EmptyState title="No variants yet" actions={canManage ? <Button onClick={() => setEditing({ id: null })}>Add variant</Button> : null}>
            <p className="text-muted">A product is sold through its variants. Add at least one.</p>
          </EmptyState>
        }
      />
      {editing && (editing.id === null || editingVariant) && (
        <VariantDrawer key={editing.id ?? 'new'} storeId={storeId} product={product} variant={editingVariant} onClose={() => setEditing(null)} />
      )}
      {pricingVariant && <VariantPricesDrawer key={pricingVariant.id} storeId={storeId} product={product} variant={pricingVariant} canManagePrices={canManagePrices} ownedElsewhere={ownedElsewhere} stallShared={stallShared} onClose={() => setPricingId(null)} />}
      {checkingVariant && <VariantDiagnosticsDrawer key={checkingVariant.id} storeId={storeId} product={product} variant={checkingVariant} onClose={() => setCheckingId(null)} />}
      {linkingVariant && <RequirementsDrawer storeId={storeId} product={product} variant={linkingVariant} onClose={() => setLinkingId(null)} />}
      <ConfirmDialog
        open={Boolean(deletingVariant)}
        title={`Delete ${deletingVariant?.title ?? 'variant'}?`}
        confirmLabel="Delete variant"
        pendingLabel="Deleting…"
        pending={remove.isPending}
        onCancel={() => setDeletingId(null)}
        onConfirm={() =>
          remove.mutate(
            { variantId: deletingId },
            {
              onSuccess: () => notify({ tone: 'success', title: 'Variant deleted' }),
              onError: (error) => notify({ tone: 'danger', title: 'Variant not deleted', body: describeFailure(error) }),
              onSettled: () => setDeletingId(null),
            },
          )
        }
      >
        The variant leaves the storefront. Past orders keep their own copy. A variant with active reservations cannot be deleted.
      </ConfirmDialog>
    </Card>
  );
}
