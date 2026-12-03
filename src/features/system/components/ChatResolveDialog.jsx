import { useState } from 'react';
import { Alert, ConfirmDialog, TextArea, useNotify } from '@common/components/ui';
import { useResolveChatReport } from '../hooks/useChatReports.js';
import { NOTE_MAX, OUTCOMES, describeChatFailure, excerpt, isUnknownOutcome } from '../utils/chat-copy.js';

/**
 * Confirms a resolution of one report (E21-T03) and waits for the server's answer. A replay of an applied resolution is a
 * 409 (`alreadyResolved`), so after an unknown outcome (network or 5xx) the person is told to check the report first.
 */
export function ChatResolveDialog({ outcome, report, onClose }) {
  const copy = OUTCOMES[outcome];
  const mutation = useResolveChatReport(report.id);
  const { notify } = useNotify();
  const [note, setNote] = useState('');
  const unknown = isUnknownOutcome(mutation.error);
  const tooLong = [...note].length > NOTE_MAX;
  const send = () => {
    if (tooLong) return;
    mutation.mutate(
      { outcome, note: note.trim() },
      {
        onSuccess: () => {
          notify({ tone: 'success', title: copy.done });
          onClose();
        },
        onError: (error) => {
          if (!isUnknownOutcome(error)) {
            notify({ tone: 'warning', title: 'Report not changed', body: describeChatFailure(error) });
            onClose();
          }
        },
      },
    );
  };
  return (
    <ConfirmDialog open title={copy.title} tone={copy.tone} confirmLabel={unknown ? 'Send again' : copy.label} pendingLabel={copy.pending} pending={mutation.isPending} onConfirm={send} onCancel={onClose}>
      <div className="stack">
        <p>{copy.text}</p>
        <p className="text-muted text-small">“{excerpt(report.message?.text)}”</p>
        <TextArea label="Note (optional)" rows={3} value={note} onChange={(e) => setNote(e.target.value)} readOnly={mutation.isPending || unknown} error={tooLong ? `Use at most ${NOTE_MAX} characters.` : undefined} />
        {unknown && (
          <Alert tone="warning" live="assertive" title="No answer from the server.">
            The report may or may not have been resolved. Check its status first: if it was already resolved, sending it again is refused.
          </Alert>
        )}
      </div>
    </ConfirmDialog>
  );
}
