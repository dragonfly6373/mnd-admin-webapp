// Result share links (TASK-029, backend E16-T13): the choices a manager makes and the body the backend takes.

export const AUDIENCE_OPTIONS = [
  { value: 'respondents', label: 'People who answered' },
  { value: 'signed_in', label: 'Anyone signed in' },
  { value: 'restricted', label: 'Named staff only' },
  { value: 'anyone', label: 'Anyone with the link' },
];
export const RELEASE_OPTIONS = [
  { value: 'immediately', label: 'At once' },
  { value: 'after_submit', label: 'After the person has answered' },
  { value: 'after_close', label: 'After the survey closes' },
];
export const AUDIENCE_LABEL = Object.fromEntries(AUDIENCE_OPTIONS.map((o) => [o.value, o.label]));
export const RELEASE_LABEL = Object.fromEntries(RELEASE_OPTIONS.map((o) => [o.value, o.label]));

/** "Anyone with the link" cannot wait for an answer: nobody is known to have answered (the backend answers 400). */
export const releaseAllowed = (audience, release) => !(audience === 'anyone' && release === 'after_submit');

/** A local `datetime-local` value as an ISO instant, or null when blank or not a date. */
export function fromLocalInput(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** The form errors by field; empty when the form can be sent. `now` is injectable for tests. */
export function validateShare(form, now = Date.now()) {
  const errors = {};
  if (!releaseAllowed(form.audience, form.release)) errors.release = 'Anyone with the link cannot be released after they answer. Pick another release or audience.';
  if (form.expiresAt) {
    const at = fromLocalInput(form.expiresAt);
    if (!at) errors.expiresAt = 'Enter a valid expiry.';
    else if (new Date(at).getTime() <= now) errors.expiresAt = 'The expiry must be in the future.';
  }
  if (form.subset && form.questionKeys.length === 0) errors.questionKeys = 'Pick at least one question, or show every question.';
  return errors;
}

/** The body for `POST …/result-shares`. `null` question keys mean every question. */
export function toShareBody(form) {
  return {
    audience: form.audience,
    release: form.release,
    expiresAt: fromLocalInput(form.expiresAt),
    includeFeaturedText: Boolean(form.includeFeaturedText),
    questionKeys: form.subset ? form.questionKeys : null,
  };
}

/** A share's state for the list: revoked, expired or live. */
export function shareState(share, now = Date.now()) {
  if (share.revokedAt) return { label: 'Revoked', tone: 'neutral' };
  if (share.expiresAt && new Date(share.expiresAt).getTime() <= now) return { label: 'Expired', tone: 'warning' };
  return { label: 'Live', tone: 'success' };
}
