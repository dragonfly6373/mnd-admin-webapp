// Labels and failure wording for survey screens (TASK-029).
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';
import { describeError } from '@common/components/feedback/ErrorState.jsx';

export const SURVEY_STATUS = {
  draft: { tone: 'neutral', label: 'Draft' },
  active: { tone: 'success', label: 'Active' },
  paused: { tone: 'warning', label: 'Paused' },
  closed: { tone: 'neutral', label: 'Closed' },
};

export const TRIGGER_LABEL = { post_delivery: 'After delivery', always_on: 'Always on', periodic: 'Periodic', manual: 'Manual' };
export const MODE_LABEL = { identified: 'Identified', confidential: 'Confidential', open: 'Open' };
export const QUESTION_TYPE = { nps: 'NPS', csat: 'CSAT', ces: 'Effort score', rating: 'Rating', single_choice: 'Single choice', multi_choice: 'Multiple choice', text: 'Text' };

/** Why a published survey is not taking answers now (`closedReason`, backend §11.3.2). */
export const CLOSED_REASON = {
  draft: 'It is a draft: publish a version first.',
  paused: 'It is paused.',
  closed: 'It is closed for good.',
  notYetOpen: 'Its opening time has not come yet.',
  dueDatePassed: 'Its due date has passed.',
  limitReached: 'It reached its response limit.',
};

/** The survey engine answers 404 on every survey route while its switch is off. */
export const SURVEYS_OFF =
  'Surveys may be switched off on this backend (store.feedback.surveys.enabled). Ask the platform team if you expected them to be on.';

/** Status moves the backend accepts (`SurveyDefinitionService.changeStatus`): draft has none; closed is final. */
export const STATUS_MOVES = {
  active: [{ to: 'paused', label: 'Pause', tone: 'primary' }, { to: 'closed', label: 'Close for good', tone: 'danger' }],
  paused: [{ to: 'active', label: 'Resume', tone: 'primary' }, { to: 'closed', label: 'Close for good', tone: 'danger' }],
  draft: [],
  closed: [],
};

export const MOVE_TEXT = {
  paused: 'Respondents stop receiving and answering this survey until you resume it.',
  active: 'Respondents can receive and answer this survey again, while its schedule and response limit allow.',
  closed: 'Closing is final: the survey stops for good and cannot be reopened. Results stay available.',
};

const BY_KIND = {
  [ErrorKind.FORBIDDEN]: 'Managing surveys needs the survey management permission in this store.',
  [ErrorKind.NOT_FOUND]: `This survey was not found in this store. ${SURVEYS_OFF}`,
  [ErrorKind.CONFLICT]: 'The survey changed since you opened it, or it is closed. It was reloaded.',
};

/** One sentence for a failed survey write. */
export function describeSurveyFailure(error) {
  if (!isApiRequestError(error)) return describeError(error).body;
  if (error.kind === ErrorKind.VALIDATION || error.kind === ErrorKind.UNPROCESSABLE || error.kind === ErrorKind.CONFLICT) {
    const detail = error.formErrors[0] ?? Object.values(error.fieldErrors)[0]?.[0];
    if (detail) return error.kind === ErrorKind.CONFLICT ? `${detail}. ${BY_KIND[ErrorKind.CONFLICT]}` : detail;
  }
  return BY_KIND[error.kind] ?? describeError(error).body;
}

export { isUnknownOutcome } from '@common/api/api-error.js';

/** One sentence for a failed CSV export (a 400 is the date range or the 50,000-response limit; the backend says which). */
export function describeExportFailure(error) {
  if (isApiRequestError(error)) {
    if (error.kind === ErrorKind.VALIDATION) return `${error.formErrors[0] ?? Object.values(error.fieldErrors)[0]?.[0] ?? 'The export was refused.'} Narrow it with the dates or the version.`;
    if (error.kind === ErrorKind.FORBIDDEN) return 'Exporting needs the survey management permission in this store.';
    if (error.kind === ErrorKind.NOT_FOUND) return `The export was not found. ${SURVEYS_OFF}`;
  }
  return describeError(error).body;
}
