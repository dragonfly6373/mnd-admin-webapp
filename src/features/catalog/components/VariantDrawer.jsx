import { useMemo, useState } from 'react';
import { isApiRequestError } from '@common/api/api-error.js';
import { Button, Checkbox, Drawer, FormErrorSummary, Select, TextInput, useNotify } from '@common/components/ui';
import { useSaveVariant } from '../hooks/useCatalog.js';
import { FORM_ERROR_KINDS, mapFieldErrors, toSummary } from '../utils/catalog-copy.js';
import { DIMENSIONS } from '../utils/product-form.js';
import { createVariantBody, toVariantDraft, updateVariantBody, validateVariant, variantFieldFor } from '../utils/variant-form.js';
import { WriteError } from './WriteError.jsx';

const CODES = [
  ['sku', 'SKU'],
  ['barcode', 'Barcode'],
  ['ean', 'EAN'],
  ['upc', 'UPC'],
];
const CUSTOMS = [
  ['originCountry', 'Country of origin'],
  ['material', 'Material'],
  ['hsCode', 'HS code'],
  ['midCode', 'MID code'],
];
const fieldId = (key) => `variant-${key}`;
const labels = Object.fromEntries([...CODES, ...CUSTOMS, ['title', 'Title'], ['rank', 'Position'], ['thumbnail', 'Thumbnail'], ['selection', 'Options'], ...DIMENSIONS.map((d) => [d, d[0].toUpperCase() + d.slice(1)])]);

/** Create (`variant` null) or edit one variant of `product`. */
export function VariantDrawer({ storeId, product, variant, onClose }) {
  const [draft, setDraft] = useState(() => toVariantDraft(product, variant));
  const [clientErrors, setClientErrors] = useState(null);
  const save = useSaveVariant(storeId, product.id);
  const { notify } = useNotify();

  const body = variant ? updateVariantBody(product, variant, draft) : createVariantBody(draft);
  const changed = variant ? body !== null : true;
  const serverError = isApiRequestError(save.error) ? save.error : null;
  const formError = serverError && FORM_ERROR_KINDS.has(serverError.kind) ? serverError : null;
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: mapFieldErrors(formError, variantFieldFor) }, [formError]);
  const errorFor = (key) => clientErrors?.fieldErrors[key] ?? summaryError?.fieldErrors[key];
  const set = (key) => (event) => setDraft((d) => ({ ...d, [key]: event.target.value }));
  const fieldIds = Object.fromEntries(Object.keys(labels).map((k) => [k, fieldId(k)]));

  const submit = (event) => {
    event.preventDefault();
    if (!changed) return;
    const errors = validateVariant(draft, variant);
    if (Object.keys(errors).length) return setClientErrors(toSummary(errors));
    setClientErrors(null);
    save.mutate(
      { variantId: variant?.id, body },
      {
        onSuccess: (saved) => {
          notify({ tone: 'success', title: variant ? 'Variant saved' : 'Variant added', body: saved.title });
          onClose();
        },
      },
    );
    return undefined;
  };

  const pending = save.isPending;
  return (
    <Drawer open title={variant ? `Edit ${variant.title}` : 'New variant'} onClose={() => !pending && onClose()}>
      <form className="stack" onSubmit={submit} noValidate aria-label={variant ? 'Edit variant' : 'New variant'}>
        {serverError && !formError && <WriteError error={serverError} />}
        <FormErrorSummary error={clientErrors ?? summaryError} fieldIds={fieldIds} labels={labels} />
        <fieldset className="stack fieldset--plain" disabled={pending}>
          <legend className="visually-hidden">Variant</legend>
          <TextInput id={fieldId('title')} label="Title" required maxLength={255} value={draft.title} onChange={set('title')} error={errorFor('title')} data-autofocus />
          {product.options.length > 0 && (
            <div className="stack stack--tight" id={fieldId('selection')}>
              {product.options.map((option) => (
                <Select
                  key={option.id}
                  label={option.title}
                  value={draft.selection[option.id] ?? ''}
                  onChange={(e) => setDraft((d) => ({ ...d, selection: { ...d.selection, [option.id]: e.target.value } }))}
                  options={[{ value: '', label: 'Not set' }, ...[...option.values].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0)).map((v) => ({ value: v.id, label: v.value }))]}
                />
              ))}
              {errorFor('selection') && <p className="field-error">{errorFor('selection').join(' ')}</p>}
              <p className="field-help">Two variants cannot have the same combination.</p>
            </div>
          )}
          <div className="form-grid">
            {CODES.map(([key, label]) => (
              <TextInput key={key} id={fieldId(key)} label={label} maxLength={255} value={draft[key]} onChange={set(key)} error={errorFor(key)} spellCheck={false} autoComplete="off" />
            ))}
          </div>
          <Checkbox label="Track inventory" checked={draft.manageInventory} onChange={(e) => setDraft((d) => ({ ...d, manageInventory: e.target.checked }))} help="A tracked variant needs linked inventory items before it can be sold." />
          <Checkbox label="Allow backorders" checked={draft.allowBackorder} onChange={(e) => setDraft((d) => ({ ...d, allowBackorder: e.target.checked }))} />
          <div className="form-grid">
            <TextInput id={fieldId('rank')} label="Position" inputMode="numeric" value={draft.rank} onChange={set('rank')} error={errorFor('rank')} help="Lower numbers are listed first." />
            <TextInput id={fieldId('thumbnail')} label="Thumbnail" type="url" value={draft.thumbnail} onChange={set('thumbnail')} error={errorFor('thumbnail')} placeholder="https://" />
            {DIMENSIONS.map((key) => (
              <TextInput key={key} id={fieldId(key)} label={labels[key]} inputMode="decimal" value={draft[key]} onChange={set(key)} error={errorFor(key)} />
            ))}
            {CUSTOMS.map(([key, label]) => (
              <TextInput key={key} id={fieldId(key)} label={label} maxLength={255} value={draft[key]} onChange={set(key)} error={errorFor(key)} />
            ))}
          </div>
        </fieldset>
        <div className="inline">
          <Button type="submit" variant="primary" icon="content-save-outline" pending={pending} pendingLabel="Saving…" disabled={!changed}>
            {variant ? 'Save variant' : 'Add variant'}
          </Button>
          <Button disabled={pending} onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Drawer>
  );
}
