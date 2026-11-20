import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { PageActions, usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { Button, Card, ConfirmDialog, DataTable, EmptyState, ErrorState, KeyValueList, LinkButton, LoadingState, QuantityText, useNotify } from '@common/components/ui';
import { AccessDeniedPage } from '@features/iam';
import { RequireStore } from '@features/storeconfig';
import { ItemDrawer } from '../components/ItemDrawer.jsx';
import { LevelsTable } from '../components/LevelsTable.jsx';
import { NewLevelDialog } from '../components/StockDialogs.jsx';
import { useCatalogAccess } from '../hooks/useCatalogAccess.js';
import { useDeleteInventoryItem, useInventoryItem, useLocationLookup } from '../hooks/useInventory.js';
import { describeFailure } from '../utils/catalog-copy.js';

const none = <span className="text-muted">None</span>;
const labelOf = (item) => item.sku || item.title || item.id;

function ItemDetail({ storeId, itemId }) {
  const { canManageInventory: canManage, canReadCatalog } = useCatalogAccess();
  const item = useInventoryItem(storeId, itemId);
  const locations = useLocationLookup(storeId);
  const remove = useDeleteInventoryItem(storeId);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { notify } = useNotify();
  const navigate = useNavigate();
  usePageTitle(item.data ? labelOf(item.data) : null);

  if (item.isPending) return <LoadingState label="Loading the inventory item…" />;
  if (item.error?.kind === 'forbidden') return <AccessDeniedPage />;
  if (item.error?.kind === 'not-found') {
    return (
      <EmptyState title="Inventory item not found" actions={<LinkButton to="/inventory/items">Back to inventory items</LinkButton>}>
        <p className="text-muted">It may have been deleted.</p>
      </EmptyState>
    );
  }
  if (item.error) return <ErrorState error={item.error} onRetry={() => item.refetch()} />;
  const data = item.data;
  const stockedAt = new Set(data.levels.map((l) => l.locationId));
  const newLocations = locations.options.filter((o) => !stockedAt.has(o.value));
  const totalStocked = data.levels.reduce((sum, l) => sum + Number(l.stockedQuantity), 0);

  return (
    <div className="stack">
      {canManage && (
        <PageActions>
          <Button icon="pencil-outline" onClick={() => setEditing(true)}>Edit item</Button>
          <Button variant="danger" icon="delete-outline" onClick={() => setDeleting(true)}>Delete item</Button>
        </PageActions>
      )}
      <Card title="Item">
        <KeyValueList
          items={[
            { term: 'SKU', value: data.sku ? <code className="text-mono">{data.sku}</code> : none },
            { term: 'Title', value: data.title || none },
            { term: 'Unit of measure', value: data.unitOfMeasure || none },
            { term: 'Requires shipping', value: data.requiresShipping ? 'Yes' : 'No' },
            { term: 'Description', value: data.description || none },
            { term: 'Dimensions (W × L × H)', value: [data.width, data.length, data.height].some((v) => v !== null) ? [data.width, data.length, data.height].map((v) => v ?? '–').join(' × ') : none },
            { term: 'Weight', value: data.weight ?? none },
            { term: 'Country of origin', value: data.originCountry || none },
          ]}
        />
      </Card>
      <Card title="Stock by location" actions={canManage ? <Button icon="plus" onClick={() => setAdding(true)}>Stock at a new location</Button> : null}>
        <LevelsTable
          storeId={storeId}
          caption={`Stock of ${labelOf(data)}`}
          levels={data.levels}
          show="item"
          locationName={locations.nameOf}
          canManage={canManage}
          empty={<p className="text-muted">Not stocked at any location yet.</p>}
        />
        <p className="field-help">Reserved counts holds from every store's checkouts.</p>
      </Card>
      <Card title="Used by variants">
        <DataTable
          caption="Variants that use this item"
          columns={[
            {
              id: 'variant',
              header: 'Variant',
              rowHeader: true,
              cell: (v) => (canReadCatalog ? <Link to={`/catalog/products/${encodeURIComponent(v.productId)}`}><code className="text-mono">{v.variantId}</code></Link> : <code className="text-mono">{v.variantId}</code>),
            },
            { id: 'qty', header: 'Quantity per unit sold', align: 'end', cell: (v) => <QuantityText value={Number(v.requiredQuantity)} /> },
          ]}
          rows={data.variants}
          getRowId={(v) => v.variantId}
          getRowLabel={(v) => `variant ${v.variantId}`}
          empty={<p className="text-muted">No variant uses this item. Link it from a product's variant (Inventory items).</p>}
        />
      </Card>
      {editing && <ItemDrawer storeId={storeId} item={data} onClose={() => setEditing(false)} />}
      {adding && <NewLevelDialog storeId={storeId} itemId={data.id} itemLabel={labelOf(data)} locationChoices={newLocations} onClose={() => setAdding(false)} />}
      <ConfirmDialog
        open={deleting}
        title={`Delete ${labelOf(data)}?`}
        confirmLabel="Delete item"
        pendingLabel="Deleting…"
        pending={remove.isPending}
        onCancel={() => setDeleting(false)}
        onConfirm={() =>
          remove.mutate(
            { itemId: data.id },
            {
              onSuccess: () => {
                notify({ tone: 'success', title: 'Inventory item deleted', body: labelOf(data) });
                navigate('/inventory/items', { replace: true });
              },
              onError: (error) => {
                notify({ tone: 'danger', title: 'Item not deleted', body: describeFailure(error) });
                setDeleting(false);
              },
            },
          )
        }
      >
        Its stock at every location ({totalStocked} in total) and its variant links are removed for every store. An item with active reservations cannot be deleted.
      </ConfirmDialog>
    </div>
  );
}

/** /inventory/items/:id (TASK-007, backend E04-T09). */
export function InventoryItemPage() {
  const { id } = useParams();
  return <RequireStore>{(storeId) => <ItemDetail key={`${storeId}:${id}`} storeId={storeId} itemId={id} />}</RequireStore>;
}

export default InventoryItemPage;
