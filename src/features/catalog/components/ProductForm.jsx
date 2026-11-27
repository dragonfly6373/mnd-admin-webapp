import { useEffect, useMemo, useState } from 'react';
import { isApiRequestError } from '@common/api/api-error.js';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  FormActions,
  FormErrorSummary,
  IconButton,
  MediaGrid,
  RadioGroup,
  Select,
  TextArea,
  TextInput,
  UnsavedChangesPrompt,
  useNotify,
  useUnsavedChanges,
} from '@common/components/ui';
import { useSalesChannels } from '@features/storeconfig';
import { MAX_PAGE } from '../api/catalog-api.js';
import { useAllCategories, useCollections } from '../hooks/useCatalog.js';
import { pathLabel } from '../utils/category-tree.js';
import { CREATE_PRODUCT_REACH, FORM_ERROR_KINDS, mapFieldErrors, PRODUCT_STATUS_OPTIONS, toSummary } from '../utils/catalog-copy.js';
import { STALL_READ_ONLY } from '../utils/catalog-copy.js';
import { OWNERSHIP_CHOICES } from '../utils/ownership.js';
import { createProductBody, DIMENSIONS, IMAGE_URL_PATTERN, productFieldFor, toProductDraft, updateProductBody, validateProduct } from '../utils/product-form.js';
import { MultiPicker } from './MultiPicker.jsx';
import { WriteError } from './WriteError.jsx';

const ids = {
  title: 'product-title',
  handle: 'product-handle',
  subtitle: 'product-subtitle',
  description: 'product-description',
  status: 'product-status',
  thumbnail: 'product-thumbnail',
  images: 'product-image-url',
  collectionId: 'product-collection',
  options: 'product-options',
  originCountry: 'product-origin',
  hsCode: 'product-hs',
  midCode: 'product-mid',
  material: 'product-material',
  ...Object.fromEntries(DIMENSIONS.map((d) => [d, `product-${d}`])),
};
const labels = {
  title: 'Title',
  handle: 'Handle',
  subtitle: 'Subtitle',
  description: 'Description',
  status: 'Status',
  thumbnail: 'Thumbnail',
  images: 'Images',
  collectionId: 'Collection',
  categoryIds: 'Categories',
  salesChannelIds: 'Sales channels',
  options: 'Options',
  originCountry: 'Country of origin',
  hsCode: 'HS code',
  midCode: 'MID code',
  material: 'Material',
  weight: 'Weight',
  length: 'Length',
  height: 'Height',
  width: 'Width',
};

/** One saved image, numbered for its label. */
const imageLabel = (index) => `Image ${index + 1}`;

const ownershipOptions = (ownedOnly) => [
  { value: OWNERSHIP_CHOICES.SHARED, label: 'Shared with every store', disabled: ownedOnly },
  { value: OWNERSHIP_CHOICES.OWNED, label: 'Owned by this store' },
];
const OWNERSHIP_HELP =
  'Any store with catalog permission can change a shared product. Only this store can change one it owns. This cannot be changed later. A market stall can create only products it owns.';
const DEFAULT_READ_ONLY = 'Editing products needs the catalog management permission. Store owners have it.';

/**
 * Create (`product` null) or edit a product. One save is one request; lists (images, categories, channels, options)
 * are sent whole when they change. Without `canManage` the form is read-only, with `readOnlyNote` saying why.
 * Create offers shared or owned by the current store (`ownerStoreId`, backend E04-T12), fixed after create.
 * `ownedOnly` (a market stall without the platform code, TASK-026) starts owned and disables the shared choice.
 */
export function ProductForm({ storeId, product, canManage, mutation, onSaved, readOnlyNote = DEFAULT_READ_ONLY, ownedOnly = false }) {
  const [base, setBase] = useState(product);
  const [draft, setDraft] = useState(() => toProductDraft(product, { ownedOnly }));
  const [initial] = useState(() => toProductDraft(product, { ownedOnly }));
  const [clientErrors, setClientErrors] = useState(null);
  const [imageUrl, setImageUrl] = useState('');
  const [imageError, setImageError] = useState(null);
  const { notify } = useNotify();

  const categories = useAllCategories(storeId);
  const collections = useCollections(storeId, { page: 0, limit: MAX_PAGE }, { picker: true });
  const channels = useSalesChannels(storeId);

  const body = canManage ? (base ? updateProductBody(base, draft) : createProductBody(draft, storeId)) : null;
  const dirty = canManage && (base ? body !== null : JSON.stringify(draft) !== JSON.stringify(initial));

  // A newer product from the server (after a save here, a variant change, or a refresh) replaces the form's state
  // only while it has no unsaved edits, so typing is never thrown away.
  const [seen, setSeen] = useState(product);
  if (product && product !== seen) {
    setSeen(product);
    if (!dirty) {
      setBase(product);
      setDraft(toProductDraft(product));
    }
  }
  const pending = mutation.isPending;
  // A created product: the form hands it to `onSaved` (which navigates away) only after the render that releases the
  // unsaved-changes guard, so the guard never holds that navigation.
  const [created, setCreated] = useState(null);
  const blocker = useUnsavedChanges(dirty && !pending && !created);
  useEffect(() => {
    if (created) onSaved?.(created);
  }, [created, onSaved]);

  const serverError = isApiRequestError(mutation.error) ? mutation.error : null;
  const formError = serverError && FORM_ERROR_KINDS.has(serverError.kind) ? serverError : null;
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: mapFieldErrors(formError, productFieldFor) }, [formError]);
  const errorFor = (key) => clientErrors?.fieldErrors[key] ?? summaryError?.fieldErrors[key];
  const errorText = (key) => errorFor(key)?.join(' ');

  const set = (key) => (event) => setDraft((d) => ({ ...d, [key]: event.target.value }));
  const setChecked = (key) => (event) => setDraft((d) => ({ ...d, [key]: event.target.checked }));
  const setOption = (index, key) => (event) =>
    setDraft((d) => ({ ...d, options: d.options.map((o, i) => (i === index ? { ...o, [key]: event.target.value } : o)) }));

  const addImage = () => {
    const url = imageUrl.trim();
    if (!IMAGE_URL_PATTERN.test(url)) return setImageError('Enter an https:// address.');
    if (draft.images.includes(url)) return setImageError('This image is already added.');
    setImageError(null);
    setImageUrl('');
    setDraft((d) => ({ ...d, images: [...d.images, url] }));
    return undefined;
  };
  const removeImage = (url) => setDraft((d) => ({ ...d, images: d.images.filter((u) => u !== url), thumbnail: d.thumbnail === url ? '' : d.thumbnail }));
  const moveImageFirst = (url) => setDraft((d) => ({ ...d, images: [url, ...d.images.filter((u) => u !== url)] }));

  const discard = () => {
    setDraft(toProductDraft(base));
    setClientErrors(null);
    mutation.reset();
  };

  const submit = (event) => {
    event.preventDefault();
    if (!dirty) return;
    const errors = validateProduct(draft, base);
    if (Object.keys(errors).length) return setClientErrors(toSummary(errors));
    setClientErrors(null);
    mutation.mutate(base ? { productId: base.id, body } : body, {
      onSuccess: (saved) => {
        notify({ tone: 'success', title: base ? 'Product saved' : 'Product created', body: saved.title });
        if (base) {
          setBase(saved);
          setDraft(toProductDraft(saved));
          onSaved?.(saved);
        } else {
          setCreated(saved);
        }
      },
    });
    return undefined;
  };

  const categoryRows = categories.data?.rows ?? [];
  const categoryOptions = categoryRows.map((c) => ({ value: c.id, label: pathLabel(categoryRows, c) + (c.active ? '' : ' (inactive)') }));
  for (const c of base?.categories ?? []) if (!categoryOptions.some((o) => o.value === c.id)) categoryOptions.push({ value: c.id, label: c.name });
  const channelOptions = (channels.data ?? []).map((c) => ({ value: c.id, label: c.disabled ? `${c.name} (disabled)` : c.name }));
  const collectionOptions = (collections.data?.rows ?? []).map((c) => ({ value: c.id, label: c.title }));
  if (draft.collectionId && !collectionOptions.some((o) => o.value === draft.collectionId)) collectionOptions.unshift({ value: draft.collectionId, label: draft.collectionId });
  const locked = !canManage || pending;

  return (
    <form className="stack" onSubmit={submit} noValidate aria-label={base ? 'Edit product' : 'New product'}>
      {!canManage && (
        <Alert tone="info" title="View only.">
          {readOnlyNote}
        </Alert>
      )}
      {serverError && !formError && <WriteError error={serverError} reach={base ? undefined : CREATE_PRODUCT_REACH} />}
      <FormErrorSummary error={clientErrors ?? summaryError} fieldIds={ids} labels={labels} />
      <fieldset className="stack fieldset--plain" disabled={locked}>
        <legend className="visually-hidden">Product details</legend>
        <Card title="Details">
          <div className="form-grid">
            <TextInput id={ids.title} label="Title" required maxLength={255} value={draft.title} onChange={set('title')} error={errorFor('title')} />
            <TextInput
              id={ids.handle}
              label="Handle"
              required={Boolean(base)}
              maxLength={255}
              value={draft.handle}
              onChange={set('handle')}
              error={errorFor('handle')}
              help={base ? 'The product address in the storefront.' : 'Leave empty to make one from the title.'}
              spellCheck={false}
              autoComplete="off"
            />
            <TextInput id={ids.subtitle} label="Subtitle" maxLength={255} value={draft.subtitle} onChange={set('subtitle')} error={errorFor('subtitle')} />
            <Select id={ids.status} label="Status" value={draft.status} onChange={set('status')} options={PRODUCT_STATUS_OPTIONS} error={errorFor('status')} help="Only published products with an enabled sales channel appear in the storefront." />
          </div>
          <TextArea id={ids.description} label="Description" rows={5} value={draft.description} onChange={set('description')} error={errorFor('description')} />
          {!base && (
            <RadioGroup
              legend="Ownership"
              options={ownershipOptions(ownedOnly)}
              value={draft.ownership}
              onChange={(ownership) => setDraft((d) => ({ ...d, ownership }))}
              help={ownedOnly ? STALL_READ_ONLY.ownership : OWNERSHIP_HELP}
            />
          )}
          <div className="inline">
            <Checkbox label="Gift card" checked={draft.giftcard} onChange={setChecked('giftcard')} />
            <Checkbox label="Discountable" checked={draft.discountable} onChange={setChecked('discountable')} help="Promotions may apply to it." />
          </div>
        </Card>

        <Card title="Media">
          <p className="text-small text-muted">Images are web addresses (https). Uploading files is not available yet.</p>
          {draft.images.length > 0 && (
            <MediaGrid label="Product images" items={draft.images.map((url, i) => ({ id: url, url, label: imageLabel(i) }))} onRemove={canManage ? removeImage : undefined} />
          )}
          {canManage && (
            <div className="input-with-action">
              <TextInput
                id={ids.images}
                label="Image address"
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addImage();
                  }
                }}
                error={imageError ?? errorFor('images')}
                placeholder="https://"
                autoComplete="off"
              />
              <Button icon="image-plus" onClick={addImage}>Add image</Button>
            </div>
          )}
          <div className="form-grid">
            <Select
              id={ids.thumbnail}
              label="Thumbnail"
              value={draft.thumbnail}
              onChange={set('thumbnail')}
              error={errorFor('thumbnail')}
              options={[{ value: '', label: 'None' }, ...draft.images.map((url, i) => ({ value: url, label: imageLabel(i) }))]}
            />
            {draft.images.length > 1 && canManage && (
              <Select
                label="Show first"
                value={draft.images[0]}
                onChange={(e) => moveImageFirst(e.target.value)}
                options={draft.images.map((url, i) => ({ value: url, label: imageLabel(i) }))}
                help="Images keep the order they were added in; this moves one to the front."
              />
            )}
          </div>
        </Card>

        <Card title="Organization">
          <Select
            id={ids.collectionId}
            label="Collection"
            value={draft.collectionId}
            onChange={set('collectionId')}
            error={errorFor('collectionId')}
            options={[{ value: '', label: 'None' }, ...collectionOptions]}
          />
          <MultiPicker
            label="Add a category"
            chosenLabel="Categories"
            options={categoryOptions}
            value={draft.categoryIds}
            onChange={(categoryIds) => setDraft((d) => ({ ...d, categoryIds }))}
            error={errorText('categoryIds')}
            disabled={locked}
            emptyText="No categories"
          />
          <MultiPicker
            label="Add a sales channel"
            chosenLabel="Sales channels"
            options={channelOptions}
            value={draft.salesChannelIds}
            onChange={(salesChannelIds) => setDraft((d) => ({ ...d, salesChannelIds }))}
            error={errorText('salesChannelIds')}
            disabled={locked}
            emptyText="No sales channels: the product is not sold anywhere"
          />
          {base && (base.typeId || base.tagIds.length > 0) && (
            <p className="text-small text-muted">
              {base.typeId && <>Type <code className="text-mono">{base.typeId}</code>. </>}
              {base.tagIds.length > 0 && <>Tags {base.tagIds.map((t) => <code key={t} className="text-mono">{t} </code>)}</>}
              Types and tags cannot be changed here yet.
            </p>
          )}
        </Card>

        <Card title="Options">
          <p className="text-small text-muted">Options such as size or colour. Variants pick one value of each. Separate values with commas.</p>
          {draft.options.map((option, index) => (
            <div key={index} className="form-grid">
              <TextInput label={`Option ${index + 1} name`} value={option.title} onChange={setOption(index, 'title')} maxLength={255} placeholder="Size" />
              <div className="input-with-action">
                <TextInput label={`Option ${index + 1} values`} value={option.values} onChange={setOption(index, 'values')} placeholder="S, M, L" />
                {canManage && (
                  <IconButton icon="delete-outline" label={`Remove option ${index + 1}`} onClick={() => setDraft((d) => ({ ...d, options: d.options.filter((_, i) => i !== index) }))} />
                )}
              </div>
            </div>
          ))}
          {errorFor('options') && <p className="field-error" id={ids.options}>{errorText('options')}</p>}
          {canManage && (
            <Button icon="plus" onClick={() => setDraft((d) => ({ ...d, options: [...d.options, { title: '', values: '' }] }))} disabled={draft.options.length >= 10}>
              Add option
            </Button>
          )}
          {base && <p className="field-help">An option or value that a variant uses cannot be removed until the variant stops using it.</p>}
        </Card>

        <Card title="Shipping and customs">
          <div className="form-grid">
            {DIMENSIONS.map((key) => (
              <TextInput key={key} id={ids[key]} label={labels[key]} inputMode="decimal" value={draft[key]} onChange={set(key)} error={errorFor(key)} />
            ))}
            <TextInput id={ids.originCountry} label="Country of origin" maxLength={255} value={draft.originCountry} onChange={set('originCountry')} error={errorFor('originCountry')} />
            <TextInput id={ids.material} label="Material" maxLength={255} value={draft.material} onChange={set('material')} error={errorFor('material')} />
            <TextInput id={ids.hsCode} label="HS code" maxLength={255} value={draft.hsCode} onChange={set('hsCode')} error={errorFor('hsCode')} />
            <TextInput id={ids.midCode} label="MID code" maxLength={255} value={draft.midCode} onChange={set('midCode')} error={errorFor('midCode')} />
          </div>
        </Card>
      </fieldset>
      {canManage && (
        <FormActions>
          <Button type="submit" variant="primary" icon="content-save-outline" pending={pending} pendingLabel="Saving…" disabled={!dirty}>
            {base ? 'Save product' : 'Create product'}
          </Button>
          <Button onClick={discard} disabled={!dirty || pending}>Discard changes</Button>
        </FormActions>
      )}
      <UnsavedChangesPrompt blocker={blocker} />
    </form>
  );
}
