// Labels and wording for the chat moderation queue (TASK-039, store E21-T03, ADR-084 A7; `ChatModerationController`).
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';
import { describeError } from '@common/components/feedback/ErrorState.jsx';

export const CHAT_MODERATE = 'platform.chat.moderate';

/** Report states of the backend (`MessageReport`). The queue lists `open` unless another status is picked. */
export const REPORT_STATUS = {
  open: { tone: 'warning', label: 'Open' },
  dismissed: { tone: 'neutral', label: 'Dismissed' },
  actioned: { tone: 'success', label: 'Message hidden' },
};
export const STATUS_OPTIONS = Object.entries(REPORT_STATUS).map(([value, { label }]) => ({ value, label }));
export const DEFAULT_STATUS = 'open';

/** The buyer's reason codes (`spam|abuse|scam|other`). */
export const REPORT_REASON = { spam: 'Spam', abuse: 'Abuse', scam: 'Scam', other: 'Other' };
export const reasonLabel = (reason) => REPORT_REASON[reason] ?? reason ?? 'Unknown';

export const SENDER_LABEL = { buyer: 'Buyer', seller: 'Seller' };
export const senderLabel = (sender) => SENDER_LABEL[sender] ?? sender ?? 'Unknown';

export const NOTE_MAX = 500;

/** Resolve outcomes: `dismissed` keeps the message, `actioned` hides it from both sides. */
export const OUTCOMES = {
  dismissed: {
    label: 'Dismiss report',
    done: 'Report dismissed',
    title: 'Dismiss this report?',
    tone: 'primary',
    pending: 'Dismissing…',
    text: 'The message stays visible to the buyer and the store. The report is closed and cannot be reopened.',
  },
  actioned: {
    label: 'Hide message',
    done: 'Message hidden',
    title: 'Hide the reported message?',
    tone: 'danger',
    pending: 'Hiding…',
    text: 'The message is removed from the conversation for both the buyer and the store. The report is closed and this cannot be undone.',
  },
};

/** A short excerpt of a message for the queue rows. */
export function excerpt(text, max = 80) {
  const chars = [...String(text ?? '').replace(/\s+/g, ' ').trim()];
  return chars.length > max ? `${chars.slice(0, max).join('')}…` : chars.join('');
}

/** The stable refusal code of a failed call (`errors[].reason`), or null. */
export function chatReasonOf(error) {
  return (error?.errors ?? []).find((e) => typeof e?.reason === 'string')?.reason ?? null;
}

const BY_REASON = {
  alreadyResolved: 'This report was already resolved by someone else. It has been reloaded.',
  reportNotFound: 'This report was not found. It may have been purged with its conversation.',
};

const BY_KIND = {
  [ErrorKind.FORBIDDEN]: 'Moderating chat needs the chat moderation permission, and a sign-in with two-step verification.',
  [ErrorKind.NOT_FOUND]: 'This report was not found. It may have been purged with its conversation.',
  [ErrorKind.CONFLICT]: 'The report is not in a state that allows this. It was reloaded: check its status.',
  [ErrorKind.VALIDATION]: 'The request was refused: pick a known status and a note of at most 500 characters.',
};

/** One sentence for a failed read or resolve; the stable reason wins over the status, an unknown one falls back to the status. */
export function describeChatFailure(error) {
  if (!isApiRequestError(error)) return describeError(error).body;
  return BY_REASON[chatReasonOf(error)] ?? BY_KIND[error.kind] ?? describeError(error).body;
}

export { isUnknownOutcome } from '@common/api/api-error.js';

/** The client route of one report. */
export const reportPath = (id) => `/system/chat-reports/${encodeURIComponent(id)}`;
