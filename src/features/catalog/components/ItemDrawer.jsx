import { useMemo, useState } from 'react';
import { isApiRequestError } from '@common/api/api-error.js';
import { Button, Checkbox, Drawer, FormErrorSummary, TextArea, TextInput, useNotify } from '@common/components/ui';
import { useSaveInventoryItem } from '../hooks/useInventory.js';
import { FORM_ERROR_KINDS, mapFieldErrors, toSummary } from '../utils/catalog-copy.js';
import { createItemBody, ITEM_DIMENSIONS, toItemDraft, updateItemBody, validateItem } from '../utils/inventory-form.js';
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
const labels = Object.fromEntries([...TEXT, ['description', 'Description'], ['thumbnail', 'Thumbnail'], ...ITEM_DIMENSIONS.map((d) => [d, `${d[0].toUpperCase()}${d.slice(1)}`])]);
const ids = Object.fromEntries(Object.keys(labels).map((k) => [k, `item-${k}`]));

/** Create (`item` null) or edit an inventory item's description. Quantities are changed per location. */
export function ItemDrawer({ storeId, item, onClose }) {
  const [draft, setDraft] = useState(() => toItemDraft(item));
  const [clientErrors, setClientErrors] = useState(null);
  const save = useSaveInventoryItem(storeId);
  const { notify } = useNotify();
  const body = item ? updateItemBody(item, draft) : createItemBody(draft);
  const changed = item ? body !== null : true;
  const serverError = isApiRequestError(save.error) ? save.error : null;
  const formError = serverError && FORM_ERROR_KINDS.has(serverError.kind) ? serverError : null;
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: mapFieldErrors(formError) }, [formError]);
  const errorFor = (key) => clientErrors?.fieldErrors[key] ?? summaryError?.fieldErrors[key];
  const set = (key) => (event) => setDraft((d) => ({ ...d, [key]: event.target.value }));
  const pending = save.isPending;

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
          notify({ tone: 'success', title: item ? 'Item saved' : 'Item created', body: saved.sku || saved.title || saved.id });
          onClose(saved);
        },
      },
    );
    return undefined;
  };

  return (
    <Drawer open title={item ? 'Edit inventory item' : 'New inventory item'} onClose={() => !pending && onClose()}>
      <form className="stack" onSubmit={submit} noValidate aria-label={item ? 'Edit inventory item' : 'New inventory item'}>
        {serverError && !formError && <WriteError error={serverError} />}
        <FormErrorSummary error={clientErrors ?? summaryError} fieldIds={ids} labels={labels} />
        <fieldset className="stack fieldset--plain" disabled={pending}>
          <legend className="visually-hidden">Inventory item</legend>
          <div className="form-grid">
            {TEXT.map(([key, label], index) => (
              <TextInput
                key={key}
                id={ids[key]}
                label={label}
                maxLength={255}
                value={draft[key]}
                onChange={set(key)}
                error={errorFor(key)}
                help={key === 'sku' ? 'Unique among inventory items.' : undefined}
                spellCheck={key === 'sku' ? false : undefined}
                autoComplete="off"
                {...(index === 0 && { 'data-autofocus': true })}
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
          <Button disabled={pending} onClick={() => onClose()}>Cancel</Button>
        </div>
      </form>
    </Drawer>
  );
}
