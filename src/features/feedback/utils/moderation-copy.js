// Labels and failure wording for review moderation (TASK-019).
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';
import { describeError } from '@common/components/feedback/ErrorState.jsx';

export const REVIEW_STATUS = {
  published: { tone: 'success', label: 'Published' },
  hidden: { tone: 'warning', label: 'Hidden' },
};

export const REPORT_STATUS = {
  open: { tone: 'warning', label: 'Open' },
  resolved: { tone: 'success', label: 'Resolved' },
  dismissed: { tone: 'neutral', label: 'Dismissed' },
};

/** Customer report reasons (backend ReviewReport.REASON_CODES); also offered as hide reasons. */
export const REPORT_REASONS = [
  { value: 'spam', label: 'Spam' },
  { value: 'offensive', label: 'Offensive' },
  { value: 'off_topic', label: 'Off topic' },
  { value: 'personal_data', label: 'Personal data' },
  { value: 'other', label: 'Other' },
];

export const RESTORE_REASONS = [
  { value: 'moderation_error', label: 'Hidden by mistake' },
  { value: 'appeal_accepted', label: 'Appeal accepted' },
  { value: 'other', label: 'Other' },
];

export const reasonLabel = (code) => [...REPORT_REASONS, ...RESTORE_REASONS].find((r) => r.value === code)?.label ?? code;

const BY_KIND = {
  [ErrorKind.FORBIDDEN]: 'You need the review moderation permission for this store.',
  [ErrorKind.NOT_FOUND]: 'This review no longer exists here: it was withdrawn or belongs to another store. The list was refreshed.',
};
const CONFLICT = {
  moderate: 'Someone already changed this review. The list was refreshed; check its status and try again if needed.',
  reply: 'The reply was changed or removed elsewhere. The latest version was loaded; review it and save again.',
};

/** One sentence for a failed moderation action; `action` is 'moderate' | 'reply' | 'report'. */
export function describeModerationFailure(error, action) {
  if (!isApiRequestError(error)) return describeError(error).body;
  if (error.kind === ErrorKind.CONFLICT && CONFLICT[action]) return CONFLICT[action];
  if (BY_KIND[error.kind]) return BY_KIND[error.kind];
  if (error.kind === ErrorKind.VALIDATION || error.kind === ErrorKind.UNPROCESSABLE) {
    return error.formErrors[0] ?? Object.values(error.fieldErrors)[0]?.[0] ?? 'Check the details and try again.';
  }
  return describeError(error).body;
}
