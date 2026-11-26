import { useMemo, useState } from 'react';
import { isApiRequestError } from '@common/api/api-error.js';
import { Button, Checkbox, Drawer, FormErrorSummary, Select, TextArea, TextInput, useNotify } from '@common/components/ui';
import { useSaveCategory } from '../hooks/useCatalog.js';
import { FORM_ERROR_KINDS, mapFieldErrors, toSummary } from '../utils/catalog-copy.js';
import { createCategoryBody, parentChoices, pathLabel, toCategoryDraft, updateCategoryBody, validateCategory } from '../utils/category-tree.js';
import { WriteError } from './WriteError.jsx';

const ids = { name: 'category-name', handle: 'category-handle', description: 'category-description', parentCategoryId: 'category-parent', rank: 'category-rank' };
const labels = { name: 'Name', handle: 'Handle', description: 'Description', parentCategoryId: 'Parent', rank: 'Position', active: 'Active', internal: 'Internal' };

/** Create (`category` null, optionally under `parentId`) or edit a category, including moving it with its subtree. */
export function CategoryDrawer({ storeId, categories, category, parentId = '', onClose }) {
  const [draft, setDraft] = useState(() => toCategoryDraft(category, parentId));
  const [clientErrors, setClientErrors] = useState(null);
  const save = useSaveCategory(storeId);
  const { notify } = useNotify();

  const body = category ? updateCategoryBody(category, draft) : createCategoryBody(draft);
  const changed = category ? body !== null : true;
  const serverError = isApiRequestError(save.error) ? save.error : null;
  const formError = serverError && FORM_ERROR_KINDS.has(serverError.kind) ? serverError : null;
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: mapFieldErrors(formError) }, [formError]);
  const errorFor = (key) => clientErrors?.fieldErrors[key] ?? summaryError?.fieldErrors[key];
  const set = (key) => (event) => setDraft((d) => ({ ...d, [key]: event.target.value }));
  const parents = parentChoices(categories, category).map((c) => ({ value: c.id, label: pathLabel(categories, c) }));

  const submit = (event) => {
    event.preventDefault();
    if (!changed) return;
    const errors = validateCategory(draft, category);
    if (Object.keys(errors).length) return setClientErrors(toSummary(errors));
    setClientErrors(null);
    save.mutate(
      { categoryId: category?.id, body },
      {
        onSuccess: (saved) => {
          notify({ tone: 'success', title: category ? 'Category saved' : 'Category created', body: saved.name });
          onClose(saved);
        },
      },
    );
    return undefined;
  };

  const pending = save.isPending;
  return (
    <Drawer open title={category ? `Edit ${category.name}` : 'New category'} onClose={() => !pending && onClose()}>
      <form className="stack" onSubmit={submit} noValidate aria-label={category ? 'Edit category' : 'New category'}>
        {serverError && !formError && <WriteError error={serverError} />}
        <FormErrorSummary error={clientErrors ?? summaryError} fieldIds={ids} labels={labels} />
        <fieldset className="stack fieldset--plain" disabled={pending}>
          <legend className="visually-hidden">Category</legend>
          <TextInput id={ids.name} label="Name" required maxLength={255} value={draft.name} onChange={set('name')} error={errorFor('name')} data-autofocus />
          <TextInput
            id={ids.handle}
            label="Handle"
            required={Boolean(category)}
            maxLength={255}
            value={draft.handle}
            onChange={set('handle')}
            error={errorFor('handle')}
            help={category ? undefined : 'Leave empty to make one from the name.'}
            spellCheck={false}
            autoComplete="off"
          />
          <Select
            id={ids.parentCategoryId}
            label="Parent"
            value={draft.parentCategoryId}
            onChange={set('parentCategoryId')}
            error={errorFor('parentCategoryId')}
            options={[{ value: '', label: 'None (top level)' }, ...parents]}
            help={category ? 'Moving a category moves everything under it. The tree has at most 10 levels.' : 'The tree has at most 10 levels.'}
          />
          <TextArea id={ids.description} label="Description" rows={3} value={draft.description} onChange={set('description')} error={errorFor('description')} />
          <TextInput id={ids.rank} label="Position" inputMode="numeric" value={draft.rank} onChange={set('rank')} error={errorFor('rank')} help="Lower numbers are listed first among their siblings." />
          <Checkbox label="Active" checked={draft.active} onChange={(e) => setDraft((d) => ({ ...d, active: e.target.checked }))} help="Only active categories appear in the storefront." />
          <Checkbox label="Internal" checked={draft.internal} onChange={(e) => setDraft((d) => ({ ...d, internal: e.target.checked }))} help="Internal categories are for staff and never appear in the storefront." />
        </fieldset>
        <div className="inline">
          <Button type="submit" variant="primary" icon="content-save-outline" pending={pending} pendingLabel="Saving…" disabled={!changed}>
            {category ? 'Save category' : 'Create category'}
          </Button>
          <Button disabled={pending} onClick={() => onClose()}>Cancel</Button>
        </div>
      </form>
    </Drawer>
  );
}
