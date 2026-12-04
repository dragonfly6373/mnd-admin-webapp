// Wording and checks for the seller side of the order chat (TASK-049, backend ADR-084).
import { MESSAGE_MAX } from '../api/order-chat-api.js';

export { MESSAGE_MAX };

/** Staff wording per stable refusal reason (`errors[].reason`): branch on it, never on the message text. */
export const CHAT_REASON_COPY = {
  invalidText: `A message must be 1 to ${MESSAGE_MAX} characters.`,
  orderClosed: 'This order is closed, so it can no longer be answered.',
  conversationNotStarted: 'The buyer has not written yet. A seller answers once the buyer has written first.',
  rateLimited: 'Too many messages were sent in a minute. Wait a moment, then send again.',
  conversationNotFound: 'This conversation is no longer in this store.',
  conversationExpired: 'This conversation has expired.',
};

/** The stable refusal code of a failed chat call, or null (403, 404 without a code, and network failures carry none). */
export function chatReasonOf(error) {
  return (error?.errors ?? []).find((e) => typeof e?.reason === 'string')?.reason ?? null;
}

/** Our wording for a failed send, by status and reason; an unknown reason falls back to the backend's message. */
export function describeSendFailure(error) {
  const reason = chatReasonOf(error);
  if (reason && CHAT_REASON_COPY[reason]) return { tone: 'warning', title: 'Message not sent', body: CHAT_REASON_COPY[reason] };
  if (error?.kind === 'forbidden') return { tone: 'danger', title: 'Not allowed', body: 'Answering the buyer needs the order management permission in this store.' };
  if (error?.kind === 'not-found') return { tone: 'warning', title: 'Message not sent', body: CHAT_REASON_COPY.conversationNotFound };
  if (error?.kind === 'validation' || error?.kind === 'conflict' || error?.kind === 'rate-limited' || error?.kind === 'unprocessable') {
    return { tone: 'warning', title: 'Message not sent', body: error.message || 'The message could not be sent.' };
  }
  return { tone: 'danger', title: 'No answer from the server', body: 'The message may or may not have been sent. Reload the conversation to check before sending it again.' };
}

/** A failed send whose outcome is unknown (no answer or a server error): the message may have been recorded. */
export const isUnknownSend = (error) => error?.kind === 'network' || error?.kind === 'server';

/** The text as the backend counts it (trimmed). */
export const sentLength = (text) => text.trim().length;

/** Checks a reply before it is sent; returns an error message or null. */
export function checkReply(text) {
  const length = sentLength(text);
  if (length === 0) return 'Write a message first.';
  if (length > MESSAGE_MAX) return `A message can have at most ${MESSAGE_MAX} characters (now ${length}).`;
  return null;
}
