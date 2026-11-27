import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { isApiRequestError } from '@common/api/api-error.js';
import { Alert, Button, Combobox, DataTable, Drawer, ErrorState, FormErrorSummary, IconButton, LoadingState, TextInput, useNotify } from '@common/components/ui';
import { useCurrentStore } from '@features/storeconfig';
import { requirementsKey, useInventoryItems, useReplaceRequirements, useSaveInventoryItem, useVariantRequirements } from '../hooks/useInventory.js';
import { FORM_ERROR_KINDS, LINK_RULE, mapFieldErrors, STALL_READ_ONLY, toSummary } from '../utils/catalog-copy.js';
import { normalizeDecimal, quantityError, sameQuantity } from '../utils/inventory-form.js';
import { Ownership, ownershipOf } from '../utils/ownership.js';
import { ItemForm } from './ItemDrawer.jsx';
import { WriteError } from './WriteError.jsx';

const MAX_ITEMS = 20;
const itemLabel = (item) => [item.sku, item.title].filter(Boolean).join(' · ') || item.id;
const toRows = (saved) => saved.items.map((i) => ({ inventoryItemId: i.inventoryItemId, label: itemLabel({ id: i.inventoryItemId, sku: i.sku, title: i.title }), quantity: String(i.requiredQuantity) }));
const allItems = () => 'items';

/** Whether the rows on screen differ from the saved links. */
function differs(rows, saved) {
  if (rows.length !== saved.items.length) return true;
  return rows.some((r) => {
    const link = saved.items.find((i) => i.inventoryItemId === r.inventoryItemId);
    return !link || !sameQuantity(r.quantity, link.requiredQuantity);
  });
}

/**
 * A variant's inventory items (TASK-007): its current links (backend E04-T10), which a save replaces all at once
 * (`PUT …/variants/{id}/inventory-items`), and "New item for this variant" (TASK-024), which creates an item already
 * linked to the variant. That item belongs to the product's owner, which is how a market stall stocks its own products
 * (backend E04-T12 Q1). One drawer holds both views, so focus returns to the row menu when it closes.
 */
export function RequirementsDrawer({ storeId, product, variant, onClose }) {
  const current = useVariantRequirements(storeId, product.id, variant.id);
  const replace = useReplaceRequirements(storeId);
  const create = useSaveInventoryItem(storeId);
  const [view, setView] = useState({ mode: 'links', returning: false });
  const pending = replace.isPending || create.isPending;
  const creating = view.mode === 'new-item';
  const showLinks = () => {
    create.reset();
    setView({ mode: 'links', returning: true });
  };

  let content;
  // The item form stays up when the refresh after its own 404 fails too, so the reach explanation is still shown.
  if (creating) content = <ItemForm item={null} link={{ product, variant }} save={create} focusOnMount onDone={showLinks} onCancel={showLinks} />;
  else if (current.isPending) content = <LoadingState label="Loading the variant's inventory items…" />;
  else if (current.isError) content = <ErrorState error={current.error} onRetry={() => current.refetch()} />;
  else {
    content = (
      <LinksForm
        storeId={storeId}
        product={product}
        variant={variant}
        saved={current.data}
        replace={replace}
        focusNewItem={view.returning}
        onNewItem={() => setView({ mode: 'new-item', returning: false })}
        onClose={onClose}
      />
    );
  }
  return (
    <Drawer open title={creating ? `New item for ${variant.title}` : `Inventory items for ${variant.title}`} onClose={() => !pending && onClose()}>
      {content}
    </Drawer>
  );
}

function LinksForm({ storeId, product, variant, saved, replace, focusNewItem, onNewItem, onClose }) {
  const queryClient = useQueryClient();
  const { isMarketStall } = useCurrentStore();
  const [draftRows, setDraftRows] = useState(null); // null until the first edit: the saved links are shown
  const rows = draftRows ?? toRows(saved);
  const edit = (change) => setDraftRows((all) => change(all ?? toRows(saved)));
  const dirty = draftRows !== null && differs(draftRows, saved);
  const [search, setSearch] = useState('');
  const [clientErrors, setClientErrors] = useState(null);
  const newItemButton = useRef(null);
  const items = useInventoryItems(storeId, { q: search.trim().slice(0, 100), page: 0, limit: 20 });
  const { notify } = useNotify();

  useEffect(() => {
    if (focusNewItem) newItemButton.current?.focus();
  }, [focusNewItem]);

  const serverError = isApiRequestError(replace.error) ? replace.error : null;
  const formError = serverError && FORM_ERROR_KINDS.has(serverError.kind) ? serverError : null;
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: mapFieldErrors(formError, allItems) }, [formError]);

  const options = (items.data?.rows ?? []).filter((i) => !rows.some((r) => r.inventoryItemId === i.id)).map((i) => ({ value: i.id, label: itemLabel(i) }));
  const add = (id) => {
    const item = items.data?.rows.find((i) => i.id === id);
    if (item) edit((r) => [...r, { inventoryItemId: id, label: itemLabel(item), quantity: '1' }]);
  };

  const submit = (event) => {
    event.preventDefault();
    const errors = {};
    if (rows.length > MAX_ITEMS) errors.items = `Link at most ${MAX_ITEMS} items.`;
    const bad = rows.find((r) => quantityError(r.quantity, 'positive'));
    if (bad) errors.items = `${bad.label}: ${quantityError(bad.quantity, 'positive')}`;
    if (Object.keys(errors).length) return setClientErrors(toSummary(errors));
    setClientErrors(null);
    replace.mutate(
      { productId: product.id, variantId: variant.id, body: { items: rows.map((r) => ({ inventoryItemId: r.inventoryItemId, requiredQuantity: normalizeDecimal(r.quantity) })) } },
      {
        onSuccess: (result) => {
          queryClient.setQueryData(requirementsKey(storeId, variant.id), result);
          notify({
            tone: result.sellable ? 'success' : 'warning',
            title: 'Inventory items saved',
            body: result.sellable ? `${variant.title} uses ${result.items.length} item(s).` : `${variant.title} tracks inventory but has no items, so it cannot be sold.`,
          });
          onClose();
        },
      },
    );
    return undefined;
  };

  const pending = replace.isPending;
  const full = rows.length >= MAX_ITEMS;
  // A stall's own product (TASK-026): the picker cannot leave out shared items (summaries carry no owner), so the
  // drawer says so and offers "New item for this variant" first.
  const stallOwned = isMarketStall && ownershipOf(product.ownerStoreId, storeId) === Ownership.THIS_STORE;
  const newItem = (
    <div className="stack stack--tight">
      <div>
        <Button ref={newItemButton} icon="plus" disabled={dirty || full} aria-describedby={dirty || full ? 'requirements-new-item-help' : undefined} onClick={onNewItem}>
          New item for this variant
        </Button>
      </div>
      {(dirty || full) && (
        <p id="requirements-new-item-help" className="text-small text-muted">
          {full ? `This variant already uses ${MAX_ITEMS} items, the most it can.` : 'Save or undo the link changes first.'}
        </p>
      )}
    </div>
  );
  return (
    <form className="stack" onSubmit={submit} noValidate aria-label="Variant inventory items">
      {!saved.manageInventory && <Alert tone="info">This variant does not track inventory, so its links are not used at checkout.</Alert>}
      {saved.manageInventory && !saved.sellable && <Alert tone="warning">This variant tracks inventory but has no items, so it cannot be sold.</Alert>}
      <p className="text-small text-muted">{stallOwned ? STALL_READ_ONLY.links : LINK_RULE[ownershipOf(product.ownerStoreId, storeId)]}</p>
      {serverError && !formError && <WriteError error={serverError} />}
      <FormErrorSummary error={clientErrors ?? summaryError} fieldIds={{ items: 'requirements-search' }} labels={{ items: 'Inventory items' }} />
      <fieldset className="stack fieldset--plain" disabled={pending}>
        <legend className="visually-hidden">Linked inventory items</legend>
        {stallOwned && newItem}
        <DataTable
          caption="Linked items"
          columns={[
            { id: 'item', header: 'Item', rowHeader: true, cell: (r) => r.label },
            {
              id: 'quantity',
              header: 'Quantity per unit',
              cell: (r) => (
                <TextInput
                  label={`Quantity of ${r.label}`}
                  inputMode="decimal"
                  value={r.quantity}
                  onChange={(e) => edit((all) => all.map((x) => (x.inventoryItemId === r.inventoryItemId ? { ...x, quantity: e.target.value } : x)))}
                  error={r.quantity && quantityError(r.quantity, 'positive')}
                />
              ),
            },
            {
              id: 'remove',
              header: 'Remove',
              cell: (r) => <IconButton icon="delete-outline" label={`Remove ${r.label}`} onClick={() => edit((all) => all.filter((x) => x.inventoryItemId !== r.inventoryItemId))} />,
            },
          ]}
          rows={rows}
          getRowId={(r) => r.inventoryItemId}
          getRowLabel={(r) => r.label}
          empty={<p className="text-muted">No items linked. Saving an empty list removes every link.</p>}
        />
        {!full && (
          <div id="requirements-search">
            <Combobox
              label="Add an inventory item"
              options={options}
              value={null}
              onChange={(id) => id && add(id)}
              onInputChange={setSearch}
              filter={false}
              loading={items.isFetching}
              placeholder="Search by SKU or title"
              emptyText={items.isError ? 'Items could not be loaded' : 'No matching items'}
            />
          </div>
        )}
        {!stallOwned && newItem}
      </fieldset>
      <div className="inline">
        <Button type="submit" variant="primary" icon="content-save-outline" pending={pending} pendingLabel="Saving…">Save links</Button>
        <Button disabled={pending} onClick={onClose}>Cancel</Button>
      </div>
    </form>
  );
}
