import { useEffect, useMemo, useRef, useState } from 'react';
import { isApiRequestError } from '@common/api/api-error.js';
import { Button, Checkbox, Drawer, FormErrorSummary, TextArea, TextInput, useNotify } from '@common/components/ui';
import { useSaveInventoryItem } from '../hooks/useInventory.js';
import { CREATE_ITEM_REACH, FORM_ERROR_KINDS, LINKED_ITEM_REACH, mapFieldErrors, toSummary, WRITE_REACH } from '../utils/catalog-copy.js';
import { createItemBody, ITEM_DIMENSIONS, itemFieldFor, toItemDraft, updateItemBody, validateItem } from '../utils/inventory-form.js';
import { WriteError } from './WriteError.jsx';

const TEXT = [
  ['sku', 'SKU'],
  ['title', 'Title'],
  ['unitOfMeasure', 'Unit of measure'],
  ['originCountry', 'Country of origin'],
  ['material', 'Material'],
  ['hsCode', 'HS code'],
  ['midCode', 'MID code'],
];
const labels = Object.fromEntries([
  ['requiredQuantity', 'Quantity per unit'],
  ...TEXT,
  ['description', 'Description'],
  ['thumbnail', 'Thumbnail'],
  ...ITEM_DIMENSIONS.map((d) => [d, `${d[0].toUpperCase()}${d.slice(1)}`]),
]);
const ids = Object.fromEntries(Object.keys(labels).map((k) => [k, `item-${k}`]));

/**
 * The inventory item form: create (`item` null), create linked to `link` `{ product, variant }` (TASK-024: the item
 * belongs to the product's owner, which is how a market stall creates one), or edit. `save` is the caller's
 * `useSaveInventoryItem` mutation, so the drawer around it can refuse to close while it runs. `focusOnMount` moves
 * focus to the first field, for a form that replaces other content inside an open drawer.
 */
export function ItemForm({ item, link = null, save, onDone, onCancel, focusOnMount = false }) {
  const [draft, setDraft] = useState(() => toItemDraft(item, { linked: Boolean(link) }));
  const [clientErrors, setClientErrors] = useState(null);
  const firstField = useRef(null);
  const { notify } = useNotify();
  const linkIds = link && { productId: link.product.id, variantId: link.variant.id };
  const body = item ? updateItemBody(item, draft) : createItemBody(draft, linkIds);
  const changed = item ? body !== null : true;
  const reach = item ? WRITE_REACH : link ? LINKED_ITEM_REACH : CREATE_ITEM_REACH;
  const serverError = isApiRequestError(save.error) ? save.error : null;
  const formError = serverError && FORM_ERROR_KINDS.has(serverError.kind) ? serverError : null;
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: mapFieldErrors(formError, itemFieldFor) }, [formError]);
  const errorFor = (key) => clientErrors?.fieldErrors[key] ?? summaryError?.fieldErrors[key];
  const set = (key) => (event) => setDraft((d) => ({ ...d, [key]: event.target.value }));
  const pending = save.isPending;

  useEffect(() => {
    if (focusOnMount) firstField.current?.focus();
  }, [focusOnMount]);

  const submit = (event) => {
    event.preventDefault();
    if (!changed) return;
    const errors = validateItem(draft, item);
    if (Object.keys(errors).length) return setClientErrors(toSummary(errors));
    setClientErrors(null);
    save.mutate(
      { itemId: item?.id, body },
      {
        onSuccess: (saved) => {
          const name = saved.sku || saved.title || saved.id;
          notify({ tone: 'success', title: item ? 'Item saved' : 'Item created', body: link ? `${name} is linked to ${link.variant.title}.` : name });
          onDone(saved);
        },
      },
    );
    return undefined;
  };

  const label = item ? 'Edit inventory item' : link ? `New item for ${link.variant.title}` : 'New inventory item';
  return (
    <form className="stack" onSubmit={submit} noValidate aria-label={label}>
      {serverError && !formError && <WriteError error={serverError} reach={reach} />}
      <FormErrorSummary error={clientErrors ?? summaryError} fieldIds={ids} labels={labels} />
      <fieldset className="stack fieldset--plain" disabled={pending}>
        <legend className="visually-hidden">Inventory item</legend>
        {link && (
          <TextInput
            id={ids.requiredQuantity}
            ref={firstField}
            label={labels.requiredQuantity}
            inputMode="decimal"
            required
            value={draft.requiredQuantity}
            onChange={set('requiredQuantity')}
            error={errorFor('requiredQuantity')}
            help={`How much of this item one ${link.variant.title} uses. The item is created linked to it.`}
            data-autofocus
          />
        )}
        <div className="form-grid">
          {TEXT.map(([key, text], index) => (
            <TextInput
              key={key}
              id={ids[key]}
              ref={index === 0 && !link ? firstField : undefined}
              label={text}
              maxLength={255}
              value={draft[key]}
              onChange={set(key)}
              error={errorFor(key)}
              help={key === 'sku' ? 'Unique among inventory items.' : undefined}
              spellCheck={key === 'sku' ? false : undefined}
              autoComplete="off"
              {...(index === 0 && !link && { 'data-autofocus': true })}
            />
          ))}
        </div>
        <TextArea id={ids.description} label="Description" rows={3} value={draft.description} onChange={set('description')} error={errorFor('description')} />
        <TextInput id={ids.thumbnail} label="Thumbnail" type="url" value={draft.thumbnail} onChange={set('thumbnail')} error={errorFor('thumbnail')} placeholder="https://" />
        <Checkbox label="Requires shipping" checked={draft.requiresShipping} onChange={(e) => setDraft((d) => ({ ...d, requiresShipping: e.target.checked }))} />
        <div className="form-grid">
          {ITEM_DIMENSIONS.map((key) => (
            <TextInput key={key} id={ids[key]} label={labels[key]} inputMode="numeric" value={draft[key]} onChange={set(key)} error={errorFor(key)} help="Whole number." />
          ))}
        </div>
      </fieldset>
      <div className="inline">
        <Button type="submit" variant="primary" icon="content-save-outline" pending={pending} pendingLabel="Saving…" disabled={!changed}>
          {item ? 'Save item' : 'Create item'}
        </Button>
        <Button disabled={pending} onClick={onCancel}>
          {link ? 'Back to links' : 'Cancel'}
        </Button>
      </div>
    </form>
  );
}

/** Create (`item` null) or edit an inventory item's description. Quantities are changed per location. */
export function ItemDrawer({ storeId, item, onClose }) {
  const save = useSaveInventoryItem(storeId);
  return (
    <Drawer open title={item ? 'Edit inventory item' : 'New inventory item'} onClose={() => !save.isPending && onClose()}>
      <ItemForm item={item} save={save} onDone={onClose} onCancel={() => onClose()} />
    </Drawer>
  );
}
