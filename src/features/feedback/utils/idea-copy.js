// Labels and failure wording for the idea box screens (TASK-030).
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';
import { describeError } from '@common/components/feedback/ErrorState.jsx';

export const IDEA_STATUS = {
  new: { tone: 'info', label: 'New' },
  under_review: { tone: 'warning', label: 'Under review' },
  planned: { tone: 'info', label: 'Planned' },
  in_progress: { tone: 'info', label: 'In progress' },
  shipped: { tone: 'success', label: 'Shipped' },
  declined: { tone: 'neutral', label: 'Declined' },
  duplicate: { tone: 'neutral', label: 'Duplicate' },
};

/** Any status may follow any other (backend E16-T11 D5), so an owner can correct a mistake. */
export const STATUS_OPTIONS = Object.entries(IDEA_STATUS).map(([value, { label }]) => ({ value, label }));

export const VISIBILITY = { private: 'Private', public: 'Public' };
export const VISIBILITY_OPTIONS = Object.entries(VISIBILITY).map(([value, label]) => ({ value, label }));
export const SORT_OPTIONS = [{ value: 'newest', label: 'Newest first' }, { value: 'most_voted', label: 'Most voted' }];
export const SUBMITTER = { customer: 'Customer', store_staff: 'Store staff' };

export const REPLY_MAX = 2000;

/** Every idea route answers 404 while the switch is off. */
export const IDEAS_OFF =
  'The idea box may be switched off on this backend (store.feedback.ideas.enabled). Ask the platform team if you expected it to be on.';

const BY_KIND = {
  [ErrorKind.FORBIDDEN]: 'Managing ideas needs the idea management permission.',
  [ErrorKind.NOT_FOUND]: `The idea was not found, or the idea box is off. ${IDEAS_OFF}`,
  [ErrorKind.CONFLICT]: 'The idea changed since you opened it. The list was reloaded: check it and try again.',
};

/** One sentence for a failed idea write. */
export function describeIdeaFailure(error) {
  if (!isApiRequestError(error)) return describeError(error).body;
  if ([ErrorKind.VALIDATION, ErrorKind.UNPROCESSABLE, ErrorKind.CONFLICT].includes(error.kind)) {
    const detail = error.formErrors[0] ?? Object.values(error.fieldErrors)[0]?.[0];
    if (detail) return error.kind === ErrorKind.CONFLICT ? `${detail}. ${BY_KIND[ErrorKind.CONFLICT]}` : detail;
  }
  return BY_KIND[error.kind] ?? describeError(error).body;
}

export { isUnknownOutcome } from '@common/api/api-error.js';
