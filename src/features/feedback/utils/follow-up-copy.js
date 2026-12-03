// Labels and form helpers for the follow-up queue (TASK-029, backend E16-T16).
export const FOLLOW_UP_STATUS = Object.freeze({
  open: { label: 'Open', tone: 'warning' },
  in_progress: { label: 'In progress', tone: 'info' },
  resolved: { label: 'Resolved', tone: 'success' },
  no_action: { label: 'No action needed', tone: 'neutral' },
});
export const FOLLOW_UP_STATUS_OPTIONS = Object.entries(FOLLOW_UP_STATUS).map(([value, { label }]) => ({ value, label }));

export const REPLY_MAX = 2000;
export const NOTE_MAX = 2000;
export const ASSIGNEE_MAX = 255;

/** Why an item opened: a rule's key, or the respondent's own request (the backend sends a `reason` code and an optional `ruleKey`). */
export function reasonText(item) {
  if (item.reason === 'contact_requested') return 'Asked to be contacted';
  if (item.ruleKey) return `Rule ${item.ruleKey}`;
  return item.reason ?? '—';
}

/** Checks a reply: 1 to 2000 characters after trimming. */
export function validateReply(text) {
  const trimmed = text.trim();
  if (!trimmed) return 'Write a reply.';
  if (trimmed.length > REPLY_MAX) return `Use at most ${REPLY_MAX} characters.`;
  return null;
}

/** `{ version, status, internalNote? }`: the note is sent only when it changed (an empty string clears it). */
export function toStatusBody(item, { status, note }) {
  const body = { version: item.version, status };
  if (note.trim() !== (item.internalNote ?? '')) body.internalNote = note.trim();
  return body;
}

/** `{ version, assigneeAuthIdentityId }`: a blank ID clears the assignment. */
export function toAssignBody(item, draft) {
  const id = draft.trim();
  return { version: item.version, assigneeAuthIdentityId: id === '' ? null : id };
}
