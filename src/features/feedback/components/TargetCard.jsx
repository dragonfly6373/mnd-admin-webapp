import { useState } from 'react';
import { isApiRequestError } from '@common/api/api-error.js';
import { Alert, Button, Card, Checkbox, ErrorState, LoadingState, TextInput, useNotify } from '@common/components/ui';
import { useCurrentStore } from '@features/storeconfig';
import { useCustomerGroups } from '@features/customer';
import { useSaveSurveyTarget, useSurveyTarget } from '../hooks/useSurveys.js';
import { describeSurveyFailure, isUnknownOutcome } from '../utils/survey-copy.js';
import { targetToDraft, toTargetBody, validateTarget } from '../utils/target-form.js';

function GroupChoices({ storeId, selected, onToggle, error }) {
  const groups = useCustomerGroups(storeId);
  if (groups.isPending) return <LoadingState label="Loading customer groups…" />;
  if (groups.error) return <Alert tone="warning">Customer groups could not be loaded, so the choice cannot be changed now.</Alert>;
  const known = new Set(groups.data.map((g) => g.id));
  const lost = selected.filter((id) => !known.has(id));
  return (
    <fieldset className="stack">
      <legend>Only these customer groups</legend>
      {groups.data.length === 0 && <p className="text-muted">This store has no customer groups yet.</p>}
      {groups.data.map((g) => <Checkbox key={g.id} label={g.name} checked={selected.includes(g.id)} onChange={() => onToggle(g.id)} />)}
      {lost.map((id) => <Checkbox key={id} label={`Unknown group ${id}`} checked onChange={() => onToggle(id)} />)}
      {error && <p className="field-error" role="alert">{error}</p>}
    </fieldset>
  );
}

function TargetForm({ storeId, survey, target, canPickGroups }) {
  const [draft, setDraft] = useState(() => targetToDraft(target));
  const [errors, setErrors] = useState({});
  const save = useSaveSurveyTarget(storeId, survey.id);
  const { notify } = useNotify();
  const unknown = isUnknownOutcome(save.error);
  const serverErrors = isApiRequestError(save.error) ? save.error.fieldErrors : {};
  const postDelivery = survey.trigger === 'post_delivery';
  const toggle = (id) => setDraft((d) => ({ ...d, groupIds: d.groupIds.includes(id) ? d.groupIds.filter((x) => x !== id) : [...d.groupIds, id] }));
  const submit = (event) => {
    event.preventDefault();
    const found = validateTarget(draft, { postDelivery });
    setErrors(found);
    if (Object.keys(found).length) return;
    save.mutate(toTargetBody(draft, survey.version), {
      onSuccess: (saved) => {
        setDraft(targetToDraft(saved));
        notify({ tone: 'success', title: saved.customerGroupIds?.length || saved.minOrderTotal ? 'Target saved' : 'Target cleared', body: 'The survey is now offered to the chosen customers only.' });
      },
    });
  };
  const clear = () => setDraft({ groupIds: [], amount: '', currency: '' });
  return (
    <form className="stack" onSubmit={submit} noValidate>
      <p className="text-muted">Leave everything empty to offer the survey to every customer. A customer must be in at least one chosen group{postDelivery ? ' and the delivered order must reach the minimum total' : ''}.</p>
      {canPickGroups
        ? <GroupChoices storeId={storeId} selected={draft.groupIds} onToggle={toggle} error={errors.groups ?? serverErrors.customerGroupIds?.[0]} />
        : <p className="text-muted">{draft.groupIds.length ? `${draft.groupIds.length} customer group(s) chosen. ` : ''}Choosing groups needs the customer group permission; the groups stay as they are.</p>}
      {postDelivery && (
        <div className="form-grid">
          <TextInput label="Minimum order total" inputMode="decimal" value={draft.amount} onChange={(e) => setDraft((d) => ({ ...d, amount: e.target.value }))} error={errors.amount ?? serverErrors['minOrderTotal.amount']?.[0]} />
          <TextInput label="Currency" value={draft.currency} onChange={(e) => setDraft((d) => ({ ...d, currency: e.target.value.toUpperCase() }))} error={errors.currency ?? serverErrors['minOrderTotal.currencyCode']?.[0]} />
        </div>
      )}
      {save.error && !unknown && <Alert tone="danger">{describeSurveyFailure(save.error)}</Alert>}
      {unknown && <Alert tone="warning" live="assertive" title="No answer from the server.">The target may or may not have been saved. Saving again is safe: it sets the same target.</Alert>}
      <div className="form-actions">
        <Button type="submit" variant="primary" pending={save.isPending} pendingLabel="Saving…">{unknown ? 'Save again' : 'Save target'}</Button>
        <Button onClick={clear} disabled={save.isPending}>Clear all</Button>
      </div>
    </form>
  );
}

/** Customer groups and minimum order total of one store customer survey (TASK-029 slice 4, backend E16-T17). */
export function TargetCard({ storeId, survey }) {
  const { permissions } = useCurrentStore();
  const target = useSurveyTarget(storeId, survey.id);
  let body;
  if (target.isPending) body = <LoadingState label="Loading the target…" />;
  else if (target.error) body = <ErrorState error={target.error} onRetry={() => target.refetch()} />;
  else body = <TargetForm key={survey.version} storeId={storeId} survey={survey} target={target.data} canPickGroups={permissions.includes('customer.groups.manage')} />;
  return <Card title="Who gets this survey">{body}</Card>;
}
