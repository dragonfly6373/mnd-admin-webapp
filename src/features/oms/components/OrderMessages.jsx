import { useState } from 'react';
import { Alert, Button, Card, DateText, EmptyState, ErrorState, FormActions, LoadingState, TextArea, useNotify } from '@common/components/ui';
import { AccessDeniedPage } from '@features/iam';
import { useConversationMessages, useOrderConversation, useSendOrderMessage } from '../hooks/useOrderChat.js';
import { checkReply, describeSendFailure, isUnknownSend, MESSAGE_MAX, sentLength } from '../utils/chat-copy.js';

const SENDER = { buyer: 'Buyer', seller: 'Seller' };

function Lines({ text }) {
  return text.split('\n').map((line, index) => (
    <span key={index}>
      {index > 0 && <br />}
      {line}
    </span>
  ));
}

function ReplyBox({ storeId, conversationId }) {
  const [text, setText] = useState('');
  const [problem, setProblem] = useState(null);
  const [unknown, setUnknown] = useState(false);
  const send = useSendOrderMessage(storeId, conversationId);
  const { notify } = useNotify();
  const length = sentLength(text);

  const submit = (event) => {
    event.preventDefault();
    const found = checkReply(text);
    setProblem(found);
    if (found || unknown) return;
    send.mutate(text, {
      onSuccess: () => {
        setText('');
        notify({ tone: 'success', title: 'Message sent' });
      },
      onError: (error) => {
        // A message that may have been recorded is never resent blindly: the thread is reloaded first.
        if (isUnknownSend(error)) setUnknown(true);
        notify(describeSendFailure(error));
      },
    });
  };

  return (
    <form className="stack" onSubmit={submit} noValidate aria-label="Reply to the buyer">
      <fieldset className="stack fieldset--plain" disabled={send.isPending}>
        <legend className="visually-hidden">Reply to the buyer</legend>
        <TextArea
          label="Your reply"
          rows={4}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setProblem(null);
          }}
          help={`${length} / ${MESSAGE_MAX} characters. The buyer sees this message under the store's name.`}
          error={problem ? [problem] : undefined}
        />
      </fieldset>
      {unknown && (
        <Alert tone="warning" title="Check before sending again.">
          The last message may or may not have been sent. The conversation was reloaded: if your message is not in it, send it again.
        </Alert>
      )}
      <FormActions>
        <Button type="submit" variant="primary" icon="message-reply-text-outline" pending={send.isPending} pendingLabel="Sending…" disabled={length === 0 && !unknown}>
          {unknown ? 'Send again' : 'Send reply'}
        </Button>
      </FormActions>
    </form>
  );
}

function Thread({ storeId, conversationId, canSend }) {
  const messages = useConversationMessages(storeId, conversationId);
  if (messages.isPending) return <LoadingState label="Loading the messages…" />;
  if (messages.error?.kind === 'forbidden') return <AccessDeniedPage />;
  if (messages.error) return <ErrorState error={messages.error} onRetry={() => messages.refetch()} />;
  // Pages come newest first, each older than the last: reverse for reading order (oldest at the top).
  const rows = messages.data.pages.flatMap((page) => page.items).reverse();
  return (
    <div className="stack">
      {messages.hasNextPage && (
        <Button icon="chevron-up" pending={messages.isFetchingNextPage} pendingLabel="Loading…" onClick={() => messages.fetchNextPage()}>
          Load older messages
        </Button>
      )}
      {rows.length ? (
        <ol className="timeline" aria-label="Messages, oldest first">
          {rows.map((message) => (
            <li key={message.id}>
              <p>
                <strong>{SENDER[message.sender] ?? message.sender}</strong> <span className="text-small text-muted"><DateText value={message.createdAt} dateStyle="medium" timeStyle="short" /></span>
              </p>
              <p><Lines text={message.text} /></p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-muted">No messages are visible in this conversation.</p>
      )}
      {canSend ? (
        <ReplyBox storeId={storeId} conversationId={conversationId} />
      ) : (
        <Alert tone="info" title="View only.">Answering the buyer needs the order management permission in this store.</Alert>
      )}
    </div>
  );
}

/**
 * The seller side of an order's chat (TASK-049, backend E21-T02, ADR-084): the thread and a reply box. `order.read`
 * reads, `order.manage` sends. A seller cannot start a conversation, and the store has no unread count, so there is no
 * badge; the thread is refreshed when the window regains focus.
 */
export function OrderMessages({ storeId, orderId, canSend }) {
  const conversation = useOrderConversation(storeId, orderId);
  if (conversation.isPending) return <LoadingState label="Loading the conversation…" />;
  if (conversation.error?.kind === 'forbidden') return <AccessDeniedPage />;
  if (conversation.error) return <ErrorState error={conversation.error} onRetry={() => conversation.refetch()} />;
  if (!conversation.data) {
    return (
      <EmptyState title="No conversation yet">
        <p className="text-muted">
          The buyer has not written about this order, so there is nothing to answer. A seller never starts a conversation. The store lists only its 100 most recent conversations, so an older one may not be found here.
        </p>
      </EmptyState>
    );
  }
  return (
    <Card title="Conversation with the buyer">
      <Thread storeId={storeId} conversationId={conversation.data.id} canSend={canSend} />
    </Card>
  );
}
