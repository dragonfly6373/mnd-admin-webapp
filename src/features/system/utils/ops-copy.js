// Labels and wording for the notification log and search-index screens (TASK-013). Both permission codes are store
// ASSUMPTIONs (ADR-086 D2, needs user confirmation).
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';
import { describeError } from '@common/components/feedback/ErrorState.jsx';

export const NOTIFICATIONS_READ = 'platform.notifications.read';
export const SEARCH_READ = 'platform.search.read';

export const NOTIFICATION_STATUS = {
  pending: { tone: 'info', label: 'Pending' },
  success: { tone: 'success', label: 'Delivered' },
  failure: { tone: 'danger', label: 'Failed' },
  skipped: { tone: 'neutral', label: 'Skipped (opted out)' },
};
export const NOTIFICATION_STATUS_OPTIONS = [{ value: '', label: 'Any status' }, ...Object.entries(NOTIFICATION_STATUS).map(([value, { label }]) => ({ value, label }))];

export const INDEX_STATUS = {
  pending: { tone: 'neutral', label: 'Pending' },
  building: { tone: 'info', label: 'Building' },
  ready: { tone: 'success', label: 'Ready' },
  error: { tone: 'danger', label: 'Error' },
};
export const SYNC_STATUS = {
  pending: { tone: 'neutral', label: 'Pending' },
  processing: { tone: 'info', label: 'Processing' },
  done: { tone: 'success', label: 'Done' },
  failed: { tone: 'danger', label: 'Failed' },
  canceled: { tone: 'neutral', label: 'Canceled' },
};

/** A date input value (yyyy-mm-dd) as the ISO-8601 instant the route takes: start of that local day, or its end. */
export function dayBound(value, end = false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return '';
  const [y, m, d] = value.split('-').map(Number);
  const date = end ? new Date(y, m - 1, d, 23, 59, 59) : new Date(y, m - 1, d, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

const BY_KIND = {
  [ErrorKind.FORBIDDEN]: 'This view needs its read permission and a sign-in with two-step verification.',
  [ErrorKind.VALIDATION]: 'A filter was refused (check the dates: "From" must not be after "To").',
};

export function describeOpsFailure(error) {
  if (!isApiRequestError(error)) return describeError(error).body;
  return BY_KIND[error.kind] ?? describeError(error).body;
}
