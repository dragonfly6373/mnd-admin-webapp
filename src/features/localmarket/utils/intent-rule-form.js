import { INTENT_LIMITS } from '../api/localmarket-api.js';

const CODE = /^[A-Za-z0-9_]{1,100}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const lines = (text) => text.split('\n').map((line) => line.trim()).filter(Boolean);

/** The form state for a new rule, or from a saved one (lists become one entry per line). */
export function ruleDraft(rule) {
  return {
    intentCode: rule?.intentCode ?? '',
    phrases: (rule?.phrases ?? []).join('\n'),
    categoryIds: (rule?.categoryIds ?? []).join('\n'),
    windowStart: rule?.windowStart ?? '',
    windowEnd: rule?.windowEnd ?? '',
    priority: String(rule?.priority ?? 0),
  };
}

const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

/**
 * Checks the form the way the backend does and builds the request. With `rule` it builds a PATCH of only the changed fields
 * (`clearWindow: true` removes a window, both ends set one); without it, a POST body. Returns `{ errors, body }`; `body` is null
 * on an error, or (for a PATCH) when nothing changed. Phrases are compared as typed with the saved, already folded ones: the
 * backend folds (lower case, no diacritics) and drops repeats, so a typed phrase that folds to a saved one is simply unchanged.
 */
export function checkRule(draft, rule) {
  const errors = {};
  const intentCode = draft.intentCode.trim().toUpperCase();
  if (!CODE.test(intentCode)) errors.intentCode = 'Use 1 to 100 letters, digits or underscores.';
  const phrases = [...new Set(lines(draft.phrases))];
  if (phrases.length === 0) errors.phrases = 'Enter at least one phrase.';
  else if (phrases.length > INTENT_LIMITS.phrases) errors.phrases = `Use at most ${INTENT_LIMITS.phrases} phrases.`;
  else if (phrases.some((p) => [...p].length > INTENT_LIMITS.phraseLength)) errors.phrases = `Each phrase can be at most ${INTENT_LIMITS.phraseLength} characters.`;
  const categoryIds = [...new Set(lines(draft.categoryIds))];
  if (categoryIds.length > INTENT_LIMITS.categories) errors.categoryIds = `Use at most ${INTENT_LIMITS.categories} categories.`;
  const start = draft.windowStart.trim();
  const end = draft.windowEnd.trim();
  if (Boolean(start) !== Boolean(end)) errors.windowStart = 'Give both ends of the time window, or neither.';
  else if (start && (!TIME.test(start) || !TIME.test(end))) errors.windowStart = 'Use times like 06:30.';
  else if (start && start === end) errors.windowStart = 'The two ends must differ.';
  const priorityText = draft.priority.trim();
  const priority = Number(priorityText);
  if (!/^\d+$/.test(priorityText) || priority > INTENT_LIMITS.priorityMax) errors.priority = `Use a whole number from 0 to ${INTENT_LIMITS.priorityMax}.`;
  if (Object.keys(errors).length) return { errors, body: null };

  if (!rule) {
    return { errors, body: { intentCode, phrases, categoryIds, ...(start ? { windowStart: start, windowEnd: end } : {}), priority } };
  }
  const body = {};
  if (intentCode !== rule.intentCode) body.intentCode = intentCode;
  if (!same(phrases, rule.phrases)) body.phrases = phrases;
  if (!same(categoryIds, rule.categoryIds)) body.categoryIds = categoryIds;
  if (start !== (rule.windowStart ?? '') || end !== (rule.windowEnd ?? '')) {
    if (start) { body.windowStart = start; body.windowEnd = end; } else body.clearWindow = true;
  }
  if (priority !== rule.priority) body.priority = priority;
  return { errors, body: Object.keys(body).length ? body : null };
}

/** "06:30 to 09:00" or "Any time". */
export const windowLabel = (rule) => (rule.windowStart ? `${rule.windowStart} to ${rule.windowEnd}` : 'Any time');
