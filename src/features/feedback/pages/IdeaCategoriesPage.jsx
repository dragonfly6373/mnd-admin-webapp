import { useState } from 'react';
import { Link } from 'react-router';
import { Alert, Button, EmptyState, ErrorState, LoadingState, TextInput, useNotify } from '@common/components/ui';
import { RequireStore } from '@features/storeconfig';
import { IdeasNotice } from '../components/IdeasNotice.jsx';
import { useCanManageIdeas, useIdeaCategories, useReplaceIdeaCategories } from '../hooks/useIdeas.js';
import { CATEGORY_MAX, categoryRows, checkCategories, LABEL_MAX, sameCategories } from '../utils/idea-categories.js';
import { describeIdeaFailure, IDEAS_OFF, isUnknownOutcome } from '../utils/idea-copy.js';

let counter = 0;
const blankRow = () => ({ key: `n${counter++}`, code: '', vi: '', en: '' });

function Editor({ storeId, list }) {
  const [rows, setRows] = useState(() => categoryRows(list));
  const [shown, setShown] = useState(false);
  const replace = useReplaceIdeaCategories(storeId);
  const { notify } = useNotify();
  const { errors } = checkCategories(rows);
  const unknown = isUnknownOutcome(replace.error);
  const change = (key, patch) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const move = (index, by) =>
    setRows((all) => {
      const next = [...all];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });
  const submit = (event) => {
    event.preventDefault();
    setShown(true);
    const { categories } = checkCategories(rows);
    if (!categories) return;
    replace.mutate(categories, { onSuccess: () => { setShown(false); notify({ tone: 'success', title: 'Idea categories saved' }); } });
  };
  return (
    <form className="stack" onSubmit={submit} noValidate>
      <p className="text-muted">
        People choose one of these when they send an idea to this store. A category you remove stays on the ideas that already have it, but new ideas cannot use it.
        {!list.custom && ' This store has no list of its own yet, so only "other" is offered.'}
      </p>
      {replace.error && !unknown && <Alert tone="danger" live="assertive">{describeIdeaFailure(replace.error)}</Alert>}
      {unknown && <Alert tone="warning" live="assertive" title="No answer from the server.">The list may or may not have been saved. Save again: it replaces the whole list, so sending it twice is harmless.</Alert>}
      {errors.list && <Alert tone="danger">{errors.list}</Alert>}
      {rows.length === 0 && <EmptyState title="No categories"><p className="text-muted">Saving an empty list leaves only "other" for new ideas.</p></EmptyState>}
      <ol className="stack list-reset">
        {rows.map((row, index) => (
          <li key={row.key} className="card stack">
            <div className="form-grid">
              <TextInput label={`Code ${index + 1}`} value={row.code} error={shown ? errors[row.key]?.code : undefined} maxLength={40} onChange={(e) => change(row.key, { code: e.target.value })} />
              <TextInput label={`Vietnamese label ${index + 1}`} value={row.vi} maxLength={LABEL_MAX} error={shown ? errors[row.key]?.label : undefined} onChange={(e) => change(row.key, { vi: e.target.value })} />
              <TextInput label={`English label ${index + 1}`} value={row.en} maxLength={LABEL_MAX} onChange={(e) => change(row.key, { en: e.target.value })} />
            </div>
            <div className="inline">
              <Button disabled={index === 0} onClick={() => move(index, -1)}>Move category {index + 1} up</Button>
              <Button disabled={index === rows.length - 1} onClick={() => move(index, 1)}>Move category {index + 1} down</Button>
              <Button variant="danger" onClick={() => setRows((all) => all.filter((r) => r.key !== row.key))}>Remove category {index + 1}</Button>
            </div>
          </li>
        ))}
      </ol>
      <div className="inline">
        <Button disabled={rows.length >= CATEGORY_MAX} onClick={() => setRows((all) => [...all, blankRow()])}>Add category</Button>
        <Button type="submit" variant="primary" pending={replace.isPending} pendingLabel="Saving…" disabled={sameCategories(rows, list)}>Save categories</Button>
        <Link to="/feedback/ideas">Back to ideas</Link>
      </div>
    </form>
  );
}

function Loader({ storeId }) {
  const categories = useIdeaCategories(storeId);
  if (categories.isPending) return <LoadingState label="Loading categories" />;
  if (categories.error?.kind === 'not-found') {
    return <EmptyState title="The idea box is not available"><p className="text-muted">{IDEAS_OFF}</p></EmptyState>;
  }
  if (categories.error) return <ErrorState error={categories.error} onRetry={() => categories.refetch()} />;
  // Keyed by the saved list, so a save (or a reload) restarts the form from what the backend holds.
  return <Editor key={JSON.stringify(categories.data)} storeId={storeId} list={categories.data} />;
}

function Gate({ storeId }) {
  return useCanManageIdeas() ? <Loader storeId={storeId} /> : <IdeasNotice />;
}

/** /feedback/ideas/categories: the store's own idea category list (TASK-030, backend E16-T11 D3). Store only: the platform's list is fixed. */
export function IdeaCategoriesPage() {
  return <RequireStore>{(storeId) => <Gate key={storeId} storeId={storeId} />}</RequireStore>;
}

export default IdeaCategoriesPage;
