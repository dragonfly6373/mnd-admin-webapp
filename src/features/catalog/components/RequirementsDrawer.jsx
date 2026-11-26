import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { isApiRequestError } from '@common/api/api-error.js';
import { Alert, Button, Combobox, DataTable, Drawer, FormErrorSummary, IconButton, TextInput, useNotify } from '@common/components/ui';
import { inventoryKeys, useInventoryItems, useReplaceRequirements } from '../hooks/useInventory.js';
import { FORM_ERROR_KINDS, mapFieldErrors, toSummary } from '../utils/catalog-copy.js';
import { normalizeDecimal, quantityError } from '../utils/inventory-form.js';
import { WriteError } from './WriteError.jsx';

const MAX_ITEMS = 20;
/** Cache key for the links last saved from this browser (the backend has no read for them; see TASK-007). */
export const requirementsKey = (variantId) => inventoryKeys.detail({ kind: 'requirements', id: variantId });
const itemLabel = (item) => [item.sku, item.title].filter(Boolean).join(' · ') || item.id;

/**
 * Sets the inventory items a variant consumes (`PUT …/variants/{id}/inventory-items`). The save replaces every link
 * the variant has. The backend offers no read of the current links, so the list starts from the links last saved in
 * this session (or empty), with a warning.
 */
export function RequirementsDrawer({ storeId, product, variant, onClose }) {
  const queryClient = useQueryClient();
  const known = queryClient.getQueryData(requirementsKey(variant.id));
  const [rows, setRows] = useState(() => (known?.items ?? []).map((i) => ({ inventoryItemId: i.inventoryItemId, label: itemLabel({ id: i.inventoryItemId, sku: i.sku, title: i.title }), quantity: String(i.requiredQuantity) })));
  const [search, setSearch] = useState('');
  const [clientErrors, setClientErrors] = useState(null);
  const items = useInventoryItems(storeId, { q: search.trim().slice(0, 100), page: 0, limit: 20 });
  const replace = useReplaceRequirements(storeId);
  const { notify } = useNotify();

  const serverError = isApiRequestError(replace.error) ? replace.error : null;
  const formError = serverError && FORM_ERROR_KINDS.has(serverError.kind) ? serverError : null;
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: mapFieldErrors(formError, () => 'items') }, [formError]);

  const options = (items.data?.rows ?? []).filter((i) => !rows.some((r) => r.inventoryItemId === i.id)).map((i) => ({ value: i.id, label: itemLabel(i) }));
  const add = (id) => {
    const item = items.data?.rows.find((i) => i.id === id);
    if (item) setRows((r) => [...r, { inventoryItemId: id, label: itemLabel(item), quantity: '1' }]);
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
        onSuccess: (saved) => {
          queryClient.setQueryData(requirementsKey(variant.id), saved);
          notify({
            tone: saved.sellable ? 'success' : 'warning',
            title: 'Inventory items saved',
            body: saved.sellable ? `${variant.title} uses ${saved.items.length} item(s).` : `${variant.title} tracks inventory but has no items, so it cannot be sold.`,
          });
          onClose();
        },
      },
    );
    return undefined;
  };

  const pending = replace.isPending;
  return (
    <Drawer open title={`Inventory items for ${variant.title}`} onClose={() => !pending && onClose()}>
      <form className="stack" onSubmit={submit} noValidate aria-label="Variant inventory items">
        <Alert tone="warning" title="Saving replaces every link of this variant.">
          {known
            ? 'The list shows the links saved from this browser.'
            : 'The current links cannot be read here yet, so the list starts empty. Check the inventory item pages first if this variant already has links.'}
        </Alert>
        {!variant.manageInventory && <Alert tone="info">This variant does not track inventory, so its links are not used at checkout.</Alert>}
        {serverError && !formError && <WriteError error={serverError} />}
        <FormErrorSummary error={clientErrors ?? summaryError} fieldIds={{ items: 'requirements-search' }} labels={{ items: 'Inventory items' }} />
        <fieldset className="stack fieldset--plain" disabled={pending}>
          <legend className="visually-hidden">Linked inventory items</legend>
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
                    onChange={(e) => setRows((all) => all.map((x) => (x.inventoryItemId === r.inventoryItemId ? { ...x, quantity: e.target.value } : x)))}
                    error={r.quantity && quantityError(r.quantity, 'positive')}
                  />
                ),
              },
              {
                id: 'remove',
                header: 'Remove',
                cell: (r) => <IconButton icon="delete-outline" label={`Remove ${r.label}`} onClick={() => setRows((all) => all.filter((x) => x.inventoryItemId !== r.inventoryItemId))} />,
              },
            ]}
            rows={rows}
            getRowId={(r) => r.inventoryItemId}
            getRowLabel={(r) => r.label}
            empty={<p className="text-muted">No items linked. Saving an empty list removes every link.</p>}
          />
          {rows.length < MAX_ITEMS && (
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
        </fieldset>
        <div className="inline">
          <Button type="submit" variant="primary" icon="content-save-outline" pending={pending} pendingLabel="Saving…">Save links</Button>
          <Button disabled={pending} onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Drawer>
  );
}
