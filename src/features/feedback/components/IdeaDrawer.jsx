import { useState } from 'react';
import { Alert, Button, DateText, Drawer, Select, StatusBadge, TextArea, TextInput, useNotify } from '@common/components/ui';
import { useTriageIdea } from '../hooks/useIdeas.js';
import { checkTriage, ideaDraft } from '../utils/idea-form.js';
import { describeIdeaFailure, IDEA_STATUS, isUnknownOutcome, REPLY_MAX, STATUS_OPTIONS, SUBMITTER, VISIBILITY_OPTIONS } from '../utils/idea-copy.js';

/**
 * Triage of one idea (backend E16-T11 D5): status, visibility, the original of a duplicate, and the owner's reply. Sends only
 * what changed, with the idea's `version` on screen: a 409 closes nothing but reloads the list, and the drawer shows the
 * refused change with the new version so it can be sent again. The write is not replay-safe (a replay after it applied is a
 * 409), so an unknown outcome locks the form and says to check the list.
 */
export function IdeaDrawer({ scope, idea, onClose }) {
  const [draft, setDraft] = useState(() => ideaDraft(idea));
  const [shown, setShown] = useState(false);
  const triage = useTriageIdea(scope);
  const { notify } = useNotify();
  const { errors, body } = checkTriage(idea, draft);
  const unknown = isUnknownOutcome(triage.error);
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));

  const submit = (event) => {
    event.preventDefault();
    setShown(true);
    if (!body) return;
    triage.mutate(
      { ideaId: idea.id, body },
      {
        onSuccess: () => {
          notify({ tone: 'success', title: 'Idea updated' });
          onClose();
        },
      },
    );
  };

  return (
    <Drawer open title="Review idea" onClose={() => !triage.isPending && onClose()}>
      <form className="stack" onSubmit={submit} noValidate>
        <div className="card stack">
          <p><strong>{idea.title}</strong></p>
          <p className="text-small">{idea.body}</p>
          <p className="text-small text-muted">
            <StatusBadge status={idea.status} map={IDEA_STATUS} /> · {idea.voteCount} {idea.voteCount === 1 ? 'vote' : 'votes'} · {SUBMITTER[idea.submitterType] ?? idea.submitterType}
            {idea.originStoreId ? ` of store ${idea.originStoreId}` : ''} · sent <DateText value={idea.createdAt} />
          </p>
          <p className="text-small text-muted">Idea ID: {idea.id}</p>
        </div>
        {triage.error && !unknown && <Alert tone="danger" live="assertive">{describeIdeaFailure(triage.error)}</Alert>}
        {unknown && (
          <Alert tone="warning" live="assertive" title="No answer from the server.">
            The change may or may not have been made. Close this panel and check the idea in the list before changing it again.
          </Alert>
        )}
        <Select label="Status" options={STATUS_OPTIONS} value={draft.status} disabled={unknown} onChange={(e) => set({ status: e.target.value })} />
        {draft.status === 'duplicate' && (
          <TextInput
            label="Original idea ID"
            required
            value={draft.duplicateOf}
            disabled={unknown}
            error={shown ? errors.duplicateOf : undefined}
            help="An idea of the same list that is not itself a duplicate."
            onChange={(e) => set({ duplicateOf: e.target.value })}
          />
        )}
        <Select
          label="Visibility"
          options={VISIBILITY_OPTIONS}
          value={draft.visibility}
          disabled={unknown}
          help="Public ideas are listed to your audience, who can vote on them. A duplicate is never listed."
          onChange={(e) => set({ visibility: e.target.value })}
        />
        <TextArea
          label="Reply"
          rows={5}
          value={draft.reply}
          disabled={unknown}
          error={errors.reply}
          help={`${draft.reply.trim().length} / ${REPLY_MAX}. The person who sent the idea sees this; leave it empty to remove a reply.`}
          onChange={(e) => set({ reply: e.target.value })}
        />
        <div className="inline">
          <Button type="submit" variant="primary" pending={triage.isPending} pendingLabel="Saving…" disabled={unknown || (!body && Object.keys(errors).length === 0)}>Save</Button>
          <Button disabled={triage.isPending} onClick={onClose}>{unknown ? 'Close' : 'Cancel'}</Button>
        </div>
      </form>
    </Drawer>
  );
}
