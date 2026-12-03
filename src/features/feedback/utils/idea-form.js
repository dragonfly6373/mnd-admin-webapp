import { REPLY_MAX } from './idea-copy.js';

/** The editable state of the triage form, from an idea as listed. */
export function ideaDraft(idea) {
  return { status: idea.status, visibility: idea.visibility, duplicateOf: idea.duplicateOf ?? '', reply: idea.reply ?? '' };
}

/**
 * The triage request for a draft (backend E16-T11 D5): only what changed, plus the idea's `version`. The duplicate link is
 * sent only when the status becomes `duplicate` (or the link itself changed while it stays one); leaving `duplicate` sends
 * none, because the backend clears it. A blank reply on an idea that had one is sent as "" (removes it).
 * Returns `{ errors, body }`; `body` is null when nothing changed or a check failed.
 */
export function checkTriage(idea, draft) {
  const errors = {};
  const body = { version: idea.version };
  let changed = false;
  if (draft.status !== idea.status) { body.status = draft.status; changed = true; }
  if (draft.visibility !== idea.visibility) { body.visibility = draft.visibility; changed = true; }
  if (draft.status === 'duplicate') {
    const link = draft.duplicateOf.trim();
    if (!link) errors.duplicateOf = 'Enter the ID of the original idea.';
    else if (link === idea.id) errors.duplicateOf = 'An idea cannot be a duplicate of itself.';
    else if (link !== (idea.duplicateOf ?? '')) { body.duplicateOf = link; changed = true; }
  }
  const reply = draft.reply.trim();
  if (reply.length > REPLY_MAX) errors.reply = `The reply can be at most ${REPLY_MAX} characters.`;
  else if (reply !== (idea.reply ?? '')) { body.reply = reply; changed = true; }
  if (Object.keys(errors).length) return { errors, body: null };
  return { errors, body: changed ? body : null };
}
