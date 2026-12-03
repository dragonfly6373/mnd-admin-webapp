import { useState } from 'react';
import { useParams } from 'react-router';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { Alert, Button, Card, DateText, EmptyState, ErrorState, KeyValueList, LinkButton, LoadingState, StatusBadge } from '@common/components/ui';
import { ChatNotice } from '../components/ChatNotice.jsx';
import { ChatResolveDialog } from '../components/ChatResolveDialog.jsx';
import { useCanModerateChat, useChatReport } from '../hooks/useChatReports.js';
import { REPORT_STATUS, reasonLabel, senderLabel } from '../utils/chat-copy.js';

const LIST = '/system/chat-reports';

function Transcript({ report }) {
  const messages = report.transcript ?? [];
  if (messages.length === 0) return <p className="text-muted">The transcript is empty.</p>;
  return (
    <ol className="stack stack--tight" aria-label="Conversation transcript">
      {messages.map((m) => (
        <li key={m.id}>
          <p className="text-small text-muted">
            {senderLabel(m.sender)} · <DateText value={m.createdAt} dateStyle="medium" timeStyle="short" />
            {m.id === report.message?.id && <> · <strong>Reported message</strong></>}
            {m.hidden && <> · Hidden</>}
          </p>
          <p>{m.text}</p>
        </li>
      ))}
    </ol>
  );
}

function ReportDetail({ report }) {
  const [outcome, setOutcome] = useState(null);
  const open = report.status === 'open';
  return (
    <div className="stack">
      <PageActions>
        <LinkButton to={LIST}>Back to reports</LinkButton>
        {open && <Button variant="primary" onClick={() => setOutcome('dismissed')}>Dismiss report</Button>}
        {open && <Button variant="danger" onClick={() => setOutcome('actioned')}>Hide message</Button>}
      </PageActions>
      <Card title="Report">
        <KeyValueList
          items={[
            { term: 'Status', value: <StatusBadge status={report.status} map={REPORT_STATUS} /> },
            { term: 'Reason', value: reasonLabel(report.reason) },
            { term: 'Buyer’s note', value: report.note || <span className="text-muted">None</span> },
            { term: 'Reported', value: <DateText value={report.reportedAt} dateStyle="medium" timeStyle="short" /> },
            { term: 'Order', value: <code className="text-mono">{report.orderId}</code> },
            { term: 'Store', value: <code className="text-mono">{report.storeId}</code> },
            { term: 'Conversation', value: <code className="text-mono">{report.conversationId}</code> },
            { term: 'Resolved', value: report.resolvedAt ? <DateText value={report.resolvedAt} dateStyle="medium" timeStyle="short" /> : <span className="text-muted">Not yet</span> },
            { term: 'Resolution note', value: report.resolutionNote || <span className="text-muted">None</span> },
          ]}
        />
      </Card>
      <Card title="Reported message">
        <p className="text-small text-muted">
          {senderLabel(report.message?.sender)} · <DateText value={report.message?.createdAt} dateStyle="medium" timeStyle="short" />
          {report.message?.hidden && <> · Hidden from both sides</>}
        </p>
        <p>{report.message?.text}</p>
      </Card>
      <Card title="Conversation">
        <Transcript report={report} />
        <p className="text-muted text-small">The last 100 messages of the conversation, oldest first. Hidden messages are marked.</p>
      </Card>
      {!open && <Alert tone="info" title="This report is resolved.">A report resolves once; it cannot be reopened.</Alert>}
      {outcome && <ChatResolveDialog key={outcome} outcome={outcome} report={report} onClose={() => setOutcome(null)} />}
    </div>
  );
}

function Detail({ id }) {
  const report = useChatReport(id);
  if (report.isPending) return <LoadingState label="Loading the report…" />;
  if (report.error?.kind === 'not-found') {
    return (
      <EmptyState title="Report not found" actions={<LinkButton to={LIST}>Back to reports</LinkButton>}>
        <p className="text-muted">It does not exist, or it was purged with its conversation.</p>
      </EmptyState>
    );
  }
  if (report.error) return <ErrorState error={report.error} onRetry={() => report.refetch()} />;
  return <ReportDetail report={report.data} />;
}

/** /system/chat-reports/:reportId: one report with its transcript, Dismiss and Hide message (TASK-039, backend E21-T03). */
export function ChatReportPage() {
  const { reportId } = useParams();
  const canModerate = useCanModerateChat();
  if (!canModerate) return <ChatNotice />;
  return <Detail key={reportId} id={reportId} />;
}

export default ChatReportPage;
