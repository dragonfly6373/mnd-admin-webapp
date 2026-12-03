import { EmptyState } from '@common/components/ui';

/** Shown instead of the screens when the signed-in person lacks `platform.chat.moderate` (no request is sent). */
export function ChatNotice() {
  return (
    <EmptyState title="Chat moderation is not available to you">
      <p className="text-muted">Reviewing reported chat messages needs the chat moderation permission. Platform permissions only apply after two-step verification.</p>
    </EmptyState>
  );
}
