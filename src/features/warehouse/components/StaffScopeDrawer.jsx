import { useState } from 'react';
import { isUnknownOutcome } from '@common/api/api-error.js';
import { StepUpCancelledError } from '@features/iam';
import { Alert, Button, Checkbox, Drawer, ErrorState, LoadingState, RadioGroup, useNotify } from '@common/components/ui';
import { useReplaceStaffScope, useStaffScope } from '../hooks/useWarehouse.js';
import { checkScope, hiddenScopeIds, scopeChanged, toScopeDraft } from '../utils/scope-form.js';

function ScopeForm({ storeId, identityId, scope, offered, onClose }) {
  const [draft, setDraft] = useState(() => toScopeDraft(scope));
  const [problem, setProblem] = useState(null);
  const [sent, setSent] = useState(null); // the body of an attempt whose outcome is unknown: locks the form
  const replace = useReplaceStaffScope(storeId);
  const { notify } = useNotify();
  const offeredIds = offered.map((l) => l.id);
  const hidden = hiddenScopeIds(scope, offeredIds);
  const locked = replace.isPending || sent !== null;
  const changed = scopeChanged(scope, draft);
  const nobody = draft.restricted && draft.ids.length === 0; // "limited to nobody" is not a scope: [] would lift the limit

  const submit = (event) => {
    event.preventDefault();
    const checked = sent ? { locationIds: sent } : checkScope(draft, [...offeredIds, ...hidden]);
    setProblem(checked.error ?? null);
    if (!checked.locationIds) return;
    replace.mutate(
      { identityId, locationIds: checked.locationIds },
      {
        onSuccess: (saved) => {
          notify({ tone: 'success', title: 'Locations saved', body: saved.restricted ? `Limited to ${saved.locationIds.length} location(s).` : 'Not limited: all locations.' });
          onClose();
        },
        onError: (failure) => {
          setSent(isUnknownOutcome(failure) ? checked.locationIds : null);
          if (failure instanceof StepUpCancelledError) notify({ tone: 'info', title: 'Not saved', body: 'Verification was cancelled. Your changes are still here.' });
        },
      },
    );
  };

  const toggle = (id, on) => setDraft((d) => ({ ...d, ids: on ? [...new Set([...d.ids, id])] : d.ids.filter((x) => x !== id) }));
  const error = replace.error instanceof StepUpCancelledError ? null : replace.error;

  return (
    <form className="stack" onSubmit={submit} noValidate aria-label="Warehouse locations">
      <p className="text-small text-muted">Person <code className="text-mono">{identityId}</code></p>
      {isUnknownOutcome(error) && (
        <Alert tone="danger" live="assertive" title="No answer from the server.">The change may or may not have been saved. Send it again: saving the same list twice is safe.</Alert>
      )}
      {error?.isStepUpRequired && <Alert tone="danger" live="assertive">The verification was not accepted, so nothing was saved. Save again to verify once more.</Alert>}
      {error?.kind === 'forbidden' && !error.isStepUpRequired && <Alert tone="danger" live="assertive">You cannot change this. It needs <code className="text-mono">store.roles.manage</code>.</Alert>}
      {error?.kind === 'not-found' && <Alert tone="warning" live="assertive">This person or one of the locations was not found. Close this window, open it again and check the list.</Alert>}
      {error?.kind === 'validation' && <Alert tone="danger" live="assertive">{error.formErrors[0] || 'The server did not accept this list of locations.'}</Alert>}
      {problem && <Alert tone="danger" live="assertive">{problem}</Alert>}
      <fieldset className="stack fieldset--plain" disabled={locked}>
        <legend className="visually-hidden">Where this person may work</legend>
        <RadioGroup
          legend="Where this person may work"
          name="scope-mode"
          value={draft.restricted ? 'limited' : 'all'}
          onChange={(value) => setDraft((d) => ({ ...d, restricted: value === 'limited' }))}
          options={[{ value: 'all', label: 'All locations (no limit)' }, { value: 'limited', label: 'Only the locations I choose' }]}
        />
        {draft.restricted && (
          <div className="stack">
            {offered.map((l) => (
              <Checkbox key={l.id} label={l.name} checked={draft.ids.includes(l.id)} onChange={(e) => toggle(l.id, e.target.checked)} />
            ))}
            {hidden.map((id) => (
              <Checkbox key={id} label={`Location ${id} (not in your own list)`} checked={draft.ids.includes(id)} onChange={(e) => toggle(id, e.target.checked)} />
            ))}
          </div>
        )}
      </fieldset>
      {nobody && <Alert tone="info">Choose at least one location, or choose "All locations". An empty list would remove the limit.</Alert>}
      <p className="field-help">Someone limited to locations sees only those in the Warehouse area, and the server answers "not found" for any other. Changes apply at their next request.</p>
      <div className="inline">
        <Button type="submit" variant="primary" icon="content-save-outline" pending={replace.isPending} pendingLabel="Saving…" disabled={(!changed || nobody) && sent === null}>
          {sent ? 'Send again' : 'Save locations'}
        </Button>
        <Button disabled={replace.isPending} onClick={onClose}>Cancel</Button>
      </div>
    </form>
  );
}

/** Edit one person's location scope (`GET|PUT …/warehouse/staff/{identityId}/locations`, `store.roles.manage`). */
export function StaffScopeDrawer({ storeId, identityId, offered, onClose }) {
  const scope = useStaffScope(storeId, identityId);
  return (
    <Drawer open title="Warehouse locations" onClose={onClose}>
      {scope.isPending && <LoadingState label="Loading this person's locations…" />}
      {scope.error && <ErrorState error={scope.error} onRetry={() => scope.refetch()} />}
      {scope.data && <ScopeForm key={identityId} storeId={storeId} identityId={identityId} scope={scope.data} offered={offered} onClose={onClose} />}
    </Drawer>
  );
}
