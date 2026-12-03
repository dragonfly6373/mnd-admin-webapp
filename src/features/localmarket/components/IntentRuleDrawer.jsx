import { useState } from 'react';
import { Alert, Button, Drawer, TextArea, TextInput, useNotify } from '@common/components/ui';
import { INTENT_LIMITS } from '../api/localmarket-api.js';
import { useCreateIntentRule, useUpdateIntentRule } from '../hooks/useLocalMarket.js';
import { checkRule, ruleDraft } from '../utils/intent-rule-form.js';
import { describeIntentFailure, isUnknownOutcome } from '../utils/stall-copy.js';

/**
 * Creates or edits an intent rule (backend E19-T09). An edit is a PATCH of only the changed fields (replay-safe). A create is
 * not replay-safe (a second send makes a second rule), so an unknown outcome locks the form and says to check the list first.
 */
export function IntentRuleDrawer({ rule, onClose }) {
  const [draft, setDraft] = useState(() => ruleDraft(rule));
  const [shown, setShown] = useState(false);
  const create = useCreateIntentRule();
  const update = useUpdateIntentRule();
  const save = rule ? update : create;
  const { notify } = useNotify();
  const { errors, body } = checkRule(draft, rule);
  const unknown = !rule && isUnknownOutcome(save.error);
  const set = (key) => (event) => setDraft((d) => ({ ...d, [key]: event.target.value }));

  const submit = (event) => {
    event.preventDefault();
    setShown(true);
    if (!body) return;
    save.mutate(rule ? { id: rule.id, body } : body, {
      onSuccess: () => {
        notify({ tone: 'success', title: rule ? 'Intent rule saved' : 'Intent rule added' });
        onClose();
      },
    });
  };
  const error = (key) => (shown ? errors[key] : undefined);
  return (
    <Drawer open title={rule ? 'Edit intent rule' : 'New intent rule'} onClose={() => !save.isPending && onClose()}>
      <form className="stack" onSubmit={submit} noValidate>
        {save.error && !unknown && <Alert tone="danger" live="assertive">{describeIntentFailure(save.error)}</Alert>}
        {unknown && <Alert tone="warning" live="assertive" title="No answer from the server.">The rule may or may not have been added. Close this panel and check the list before adding it again.</Alert>}
        <TextInput label="Intent code" required value={draft.intentCode} disabled={unknown} error={error('intentCode')} help="Letters, digits and underscores; saved in upper case, for example BREAKFAST." onChange={set('intentCode')} data-autofocus />
        <TextArea label="Phrases" required rows={5} value={draft.phrases} disabled={unknown} error={error('phrases')} help={`One phrase per line, up to ${INTENT_LIMITS.phrases}. Saved in lower case without accents, so "Phở" and "pho" are the same.`} onChange={set('phrases')} />
        <TextArea label="Category IDs" rows={3} value={draft.categoryIds} disabled={unknown} error={error('categoryIds')} help={`One catalog category ID per line, up to ${INTENT_LIMITS.categories}. The backend does not check them against the catalog.`} onChange={set('categoryIds')} />
        <div className="form-grid">
          <TextInput label="Window starts" type="time" value={draft.windowStart} disabled={unknown} error={error('windowStart')} help="Local time. Leave both empty for any time." onChange={set('windowStart')} />
          <TextInput label="Window ends" type="time" value={draft.windowEnd} disabled={unknown} help="An end before the start crosses midnight." onChange={set('windowEnd')} />
        </div>
        <TextInput label="Priority" inputMode="numeric" value={draft.priority} disabled={unknown} error={error('priority')} help={`0 to ${INTENT_LIMITS.priorityMax}; higher wins.`} onChange={set('priority')} />
        <div className="inline">
          <Button type="submit" variant="primary" pending={save.isPending} pendingLabel="Saving…" disabled={unknown || (rule && !body && Object.keys(errors).length === 0)}>{rule ? 'Save rule' : 'Add rule'}</Button>
          <Button disabled={save.isPending} onClick={onClose}>{unknown ? 'Close' : 'Cancel'}</Button>
        </div>
      </form>
    </Drawer>
  );
}
