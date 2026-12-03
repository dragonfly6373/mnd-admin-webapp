// Form helpers for a survey's settings: create (store and platform) and edit (TASK-034 slice 1). Client checks mirror
// backend `SurveyDefinitionService` (`SurveyCreateRequest`, `SurveyUpdateRequest`); the backend stays the judge.
import { fromLocalInput } from './share-form.js';

export const NAME_MAX = 150;

export const TRIGGER_CHOICES = {
  store: [
    { value: 'post_delivery', label: 'After delivery' },
    { value: 'always_on', label: 'Always on' },
  ],
  platform: [
    { value: 'post_delivery', label: 'After delivery' },
    { value: 'always_on', label: 'Always on' },
    { value: 'periodic', label: 'Periodic' },
  ],
};

/** A staff survey cannot be sent after a delivery (`SurveyDefinitionService.trigger`). */
export const triggerChoices = (platform, audience) => (platform ? TRIGGER_CHOICES.platform : TRIGGER_CHOICES.store).filter((t) => audience !== 'store_staff' || t.value !== 'post_delivery');

export const EMPTY_SETTINGS = Object.freeze({
  name: '',
  trigger: 'post_delivery',
  audience: 'customer',
  periodDays: '',
  samplingRate: '1',
  fatigueDays: '30',
  invitationTtlDays: '14',
  opensAt: '',
  closesAt: '',
  maxResponses: '',
});

/** An ISO instant as a `datetime-local` value in the browser's zone. */
export function toLocalInput(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The saved survey as form values. */
export function settingsDraft(survey) {
  return {
    name: survey.name ?? '',
    trigger: survey.trigger,
    audience: survey.audience ?? 'customer',
    periodDays: survey.periodDays ? String(survey.periodDays) : '',
    samplingRate: String(survey.samplingRate ?? 1),
    fatigueDays: String(survey.fatigueDays ?? 30),
    invitationTtlDays: String(survey.invitationTtlDays ?? 14),
    opensAt: toLocalInput(survey.opensAt),
    closesAt: toLocalInput(survey.closesAt),
    maxResponses: survey.maxResponses == null ? '' : String(survey.maxResponses),
  };
}

const WHOLE = /^\d+$/;
const wholeIn = (value, min, max) => WHOLE.test(value.trim()) && Number(value) >= min && Number(value) <= max;

/**
 * Field errors for a draft; `{}` when it can be sent. `mode` is `create` or `edit`: an edit may keep a due date that is
 * already past (the backend re-checks the clock only for a changed value; `saved` is the survey on screen).
 */
export function validateSettings(draft, { platform, mode, saved = null, now = Date.now() }) {
  const errors = {};
  const name = draft.name.trim();
  if (!name || name.length > NAME_MAX) errors.name = `Enter a name of 1 to ${NAME_MAX} characters.`;
  const rate = draft.samplingRate.trim();
  if (!/^\d(\.\d{1,4})?$/.test(rate) || Number(rate) <= 0 || Number(rate) > 1) errors.samplingRate = 'Enter a share above 0 and at most 1, with up to 4 decimals (1 asks everyone).';
  if (!wholeIn(draft.fatigueDays, 0, 365)) errors.fatigueDays = 'Enter whole days from 0 to 365.';
  if (!wholeIn(draft.invitationTtlDays, 1, 90)) errors.invitationTtlDays = 'Enter whole days from 1 to 90.';
  if (mode === 'create') {
    if (!triggerChoices(platform, draft.audience).some((t) => t.value === draft.trigger)) errors.trigger = 'Choose when the survey is sent.';
    if (draft.trigger === 'periodic' && !wholeIn(draft.periodDays, 1, 365)) errors.periodDays = 'Enter whole days from 1 to 365.';
  }
  const opens = draft.opensAt ? fromLocalInput(draft.opensAt) : null;
  const closes = draft.closesAt ? fromLocalInput(draft.closesAt) : null;
  if (draft.opensAt && !opens) errors.opensAt = 'Enter a valid date and time.';
  if (draft.closesAt && !closes) errors.closesAt = 'Enter a valid date and time.';
  if (closes && !errors.closesAt) {
    const changed = mode === 'create' || draft.closesAt !== toLocalInput(saved?.closesAt);
    if (changed && new Date(closes).getTime() <= now) errors.closesAt = 'The due date must be in the future.';
    else if (opens && new Date(closes).getTime() <= new Date(opens).getTime()) errors.closesAt = 'The due date must be after the opening time.';
  }
  if (draft.maxResponses.trim() && !wholeIn(draft.maxResponses, 1, 1000000000)) errors.maxResponses = 'Enter a whole number of 1 or more, or leave it empty for no limit.';
  return errors;
}

/** `POST …/surveys` body. Empty optional fields are left out. */
export function toCreateBody(draft, { platform }) {
  const body = {
    name: draft.name.trim(),
    trigger: draft.trigger,
    samplingRate: Number(draft.samplingRate),
    fatigueDays: Number(draft.fatigueDays),
    invitationTtlDays: Number(draft.invitationTtlDays),
  };
  if (draft.opensAt) body.opensAt = fromLocalInput(draft.opensAt);
  if (draft.closesAt) body.closesAt = fromLocalInput(draft.closesAt);
  if (draft.maxResponses.trim()) body.maxResponses = Number(draft.maxResponses);
  if (platform) {
    body.audience = draft.audience;
    if (draft.trigger === 'periodic') body.periodDays = Number(draft.periodDays);
  }
  return body;
}

/** Whether any editable setting differs from the saved survey. */
export function settingsChanged(draft, survey) {
  const saved = settingsDraft(survey);
  return ['name', 'samplingRate', 'fatigueDays', 'invitationTtlDays', 'opensAt', 'closesAt', 'maxResponses'].some((k) => draft[k].trim() !== saved[k].trim() && !(k === 'samplingRate' && Number(draft[k]) === Number(saved[k])));
}

/** `PATCH …/surveys/{id}` body: the settings `version` on screen and only the changed fields; an emptied schedule field goes in `clear`. */
export function toUpdateBody(draft, survey) {
  const saved = settingsDraft(survey);
  const body = { version: survey.version };
  const clear = [];
  if (draft.name.trim() !== saved.name.trim()) body.name = draft.name.trim();
  if (Number(draft.samplingRate) !== Number(saved.samplingRate)) body.samplingRate = Number(draft.samplingRate);
  if (draft.fatigueDays.trim() !== saved.fatigueDays) body.fatigueDays = Number(draft.fatigueDays);
  if (draft.invitationTtlDays.trim() !== saved.invitationTtlDays) body.invitationTtlDays = Number(draft.invitationTtlDays);
  for (const key of ['opensAt', 'closesAt']) {
    if (draft[key] === saved[key]) continue;
    if (draft[key]) body[key] = fromLocalInput(draft[key]);
    else clear.push(key);
  }
  if (draft.maxResponses.trim() !== saved.maxResponses) {
    if (draft.maxResponses.trim()) body.maxResponses = Number(draft.maxResponses);
    else clear.push('maxResponses');
  }
  if (clear.length) body.clear = clear;
  return body;
}

/** Template copy body: the template's code and version (latest active when absent), optional name, and the trigger. */
export function toCopyBody({ code, version, name, trigger }) {
  const body = { templateCode: code, templateVersion: version, trigger };
  if (name.trim()) body.name = name.trim();
  return body;
}
