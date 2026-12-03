import { useState } from 'react';
import { Alert, Button, Dialog, KeyValueList, Select, TextArea, TextInput, useNotify } from '@common/components/ui';
import { useAssignFollowUp, useChangeFollowUpStatus, useReplyToFollowUp, useRevealFollowUpContact } from '../hooks/useSurveys.js';
import { ASSIGNEE_MAX, FOLLOW_UP_STATUS_OPTIONS, NOTE_MAX, REPLY_MAX, toAssignBody, toStatusBody, validateReply } from '../utils/follow-up-copy.js';
import { describeSurveyFailure, isUnknownOutcome } from '../utils/survey-copy.js';

/** A dialog's save outcome: a definite failure closes it with the reason (the queue reloads); an unknown outcome stays for "Send again". */
function useOutcome(onClose) {
  const { notify } = useNotify();
  return {
    notify,
    onError: (error) => {
      if (isUnknownOutcome(error)) return;
      notify({ tone: 'warning', title: 'Not saved', body: describeSurveyFailure(error) });
      onClose();
    },
  };
}

function Unknown() {
  return <Alert tone="warning" live="assertive" title="No answer from the server.">The change may or may not have been saved. Send it again: a stale item reloads and shows what is saved.</Alert>;
}

function FormDialog({ title, onClose, pending, children, submitLabel, onSubmit, unknown, disabled }) {
  return (
    <Dialog open title={title} onClose={() => !pending && onClose()} actions={(
      <>
        <Button variant="primary" pending={pending} pendingLabel="Saving…" disabled={disabled} onClick={onSubmit}>{unknown ? 'Send again' : submitLabel}</Button>
        <Button disabled={pending} onClick={onClose}>Cancel</Button>
      </>
    )}
    >
      <div className="stack">{children}{unknown && <Unknown />}</div>
    </Dialog>
  );
}

export function StatusDialog({ storeId, surveyId, item, onClose }) {
  const [status, setStatus] = useState(item.status);
  const [note, setNote] = useState(item.internalNote ?? '');
  const change = useChangeFollowUpStatus(storeId, surveyId);
  const { notify, onError } = useOutcome(onClose);
  const unknown = isUnknownOutcome(change.error);
  const send = () => change.mutate({ id: item.id, ...toStatusBody(item, { status, note }) }, { onSuccess: () => { notify({ tone: 'success', title: 'Follow-up updated' }); onClose(); }, onError });
  return (
    <FormDialog title="Change status" onClose={onClose} pending={change.isPending} onSubmit={send} submitLabel="Save" unknown={unknown} disabled={note.length > NOTE_MAX}>
      <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value)} options={FOLLOW_UP_STATUS_OPTIONS} />
      <TextArea label="Internal note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={NOTE_MAX} help="Only your team sees the note. The respondent never does." />
    </FormDialog>
  );
}

export function AssignDialog({ storeId, surveyId, item, onClose }) {
  const [draft, setDraft] = useState(item.assigneeAuthIdentityId ?? '');
  const assign = useAssignFollowUp(storeId, surveyId);
  const { notify, onError } = useOutcome(onClose);
  const unknown = isUnknownOutcome(assign.error);
  const send = () => assign.mutate({ id: item.id, ...toAssignBody(item, draft) }, { onSuccess: () => { notify({ tone: 'success', title: draft.trim() ? 'Assigned' : 'Assignment cleared' }); onClose(); }, onError });
  return (
    <FormDialog title="Assign" onClose={onClose} pending={assign.isPending} onSubmit={send} submitLabel="Save" unknown={unknown}>
      <TextInput label="Staff identity ID" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={ASSIGNEE_MAX} help="The person must be able to manage this store's surveys. Leave empty to clear the assignment." />
    </FormDialog>
  );
}

export function ReplyDialog({ storeId, surveyId, item, onClose }) {
  const [text, setText] = useState(item.reply ?? '');
  const [error, setError] = useState(null);
  const reply = useReplyToFollowUp(storeId, surveyId);
  const { notify, onError } = useOutcome(onClose);
  const unknown = isUnknownOutcome(reply.error);
  const send = () => {
    const found = validateReply(text);
    setError(found);
    if (found) return;
    reply.mutate({ id: item.id, version: item.version, reply: text.trim() }, { onSuccess: () => { notify({ tone: 'success', title: 'Reply saved' }); onClose(); }, onError });
  };
  return (
    <FormDialog title="Reply to the respondent" onClose={onClose} pending={reply.isPending} onSubmit={send} submitLabel="Send reply" unknown={unknown}>
      <p className="text-muted">The respondent sees the reply on their list of answered surveys when signed in. A reply does not change the status.</p>
      <TextArea label="Reply" value={text} onChange={(e) => setText(e.target.value)} maxLength={REPLY_MAX} error={error} />
    </FormDialog>
  );
}

/** Asks first: every read of a contact is audited, and the answer is shown only here and never kept. */
export function ContactDialog({ storeId, surveyId, item, onClose }) {
  const reveal = useRevealFollowUpContact(storeId, surveyId);
  const contact = reveal.data;
  return (
    <Dialog open title="Respondent contact" onClose={() => !reveal.isPending && onClose()} actions={(
      <>
        {!contact && <Button variant="primary" pending={reveal.isPending} pendingLabel="Reading…" onClick={() => reveal.mutate(item.id)}>Show contact</Button>}
        <Button disabled={reveal.isPending} onClick={onClose}>{contact ? 'Close' : 'Cancel'}</Button>
      </>
    )}
    >
      <div className="stack">
        {!contact && <p>Showing the contact is recorded in the audit log with your name. Use it only to follow up on this answer.</p>}
        {reveal.error && <Alert tone="danger">{describeSurveyFailure(reveal.error)}</Alert>}
        {contact && (
          <KeyValueList items={[
            { term: 'Name', value: contact.name },
            { term: contact.contactType ?? 'Contact', value: contact.contactValue },
            { term: 'Reply in the app', value: contact.inApp ? 'Possible' : 'Not possible' },
          ]}
          />
        )}
      </div>
    </Dialog>
  );
}
