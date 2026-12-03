import { useState } from 'react';
import { useParams } from 'react-router';
import { PageActions, usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { Badge, Button, Card, DataTable, DateText, EmptyState, ErrorState, FilterBar, LinkButton, LoadingState, Pagination, Select, useUrlFilters } from '@common/components/ui';
import { isPlatformScope, surveyPath } from '../utils/scope.js';
import { SurveyScopeGate } from '../components/SurveyScopeGate.jsx';
import { FollowUpRulesCard } from '../components/FollowUpRulesCard.jsx';
import { AssignDialog, ContactDialog, ReplyDialog, StatusDialog } from '../components/FollowUpDialogs.jsx';
import { SurveysNotice } from '../components/SurveysNotice.jsx';
import { useCanManageSurveys, useFollowUps, useSurvey } from '../hooks/useSurveys.js';
import { FOLLOW_UP_STATUS, FOLLOW_UP_STATUS_OPTIONS, reasonText } from '../utils/follow-up-copy.js';
import { SURVEYS_OFF } from '../utils/survey-copy.js';

const LIMIT = 20;
const DIALOGS = { status: StatusDialog, assign: AssignDialog, reply: ReplyDialog, contact: ContactDialog };

/** Platform surveys are changed from the platform screens only. */
const managed = (scope, survey) => isPlatformScope(scope) || survey.scopeType !== 'platform';

function Queue({ storeId, surveyId }) {
  const { filters, setFilters } = useUrlFilters({ status: '', page: '0' });
  const page = Number(filters.page) || 0;
  const survey = useSurvey(storeId, surveyId);
  const queue = useFollowUps(storeId, surveyId, { status: filters.status, page, limit: LIMIT });
  const [open, setOpen] = useState(null); // { kind, id }
  usePageTitle(survey.data ? `Follow-ups: ${survey.data.name}` : 'Follow-ups');
  // The dialog reads the item from the latest list, so it carries the newest version.
  const item = open ? queue.data?.rows.find((r) => r.id === open.id) : null;
  const Dialog = open ? DIALOGS[open.kind] : null;
  const close = () => setOpen(null);
  const ask = (kind, row) => () => setOpen({ kind, id: row.id });

  let body;
  if (queue.isPending) body = <LoadingState label="Loading follow-ups…" />;
  else if (queue.error?.kind === 'not-found') body = <EmptyState title="Surveys are not available"><p className="text-muted">{SURVEYS_OFF}</p></EmptyState>;
  else if (queue.error) body = <ErrorState error={queue.error} onRetry={() => queue.refetch()} />;
  else {
    body = (
      <DataTable
        caption="Follow-ups"
        columns={[
          { id: 'reason', header: 'Why', rowHeader: true, cell: (r) => <>{reasonText(r)}{r.internalNote && <p className="text-small text-muted">Note: {r.internalNote}</p>}{r.reply && <p className="text-small text-muted">Replied: {r.reply}</p>}</> },
          { id: 'status', header: 'Status', cell: (r) => <Badge tone={FOLLOW_UP_STATUS[r.status]?.tone ?? 'neutral'}>{FOLLOW_UP_STATUS[r.status]?.label ?? r.status}</Badge> },
          { id: 'assignee', header: 'Assigned to', cell: (r) => (r.assigneeAuthIdentityId ? <code className="text-mono">{r.assigneeAuthIdentityId}</code> : <span className="text-muted">Nobody</span>) },
          { id: 'created', header: 'Opened', cell: (r) => <DateText value={r.createdAt} /> },
          { id: 'actions', header: 'Actions', cell: (r) => (
            <div className="inline">
              <Button onClick={ask('status', r)}>Status</Button>
              <Button onClick={ask('assign', r)}>Assign</Button>
              <Button disabled={!r.hasAccount} onClick={ask('reply', r)} title={r.hasAccount ? undefined : 'The respondent has no account, so an in-app reply cannot reach them.'}>Reply</Button>
              <Button disabled={!r.hasContact} onClick={ask('contact', r)}>Contact</Button>
            </div>
          ) },
        ]}
        rows={queue.data.rows}
        getRowId={(r) => r.id}
        getRowLabel={(r) => `follow-up ${reasonText(r)}`}
        empty={<EmptyState title="No follow-ups"><p className="text-muted">An item appears when an answer matches a follow-up rule or the respondent asks to be contacted.</p></EmptyState>}
      />
    );
  }
  return (
    <div className="stack">
      <PageActions><LinkButton to={surveyPath(storeId, surveyId)} icon="arrow-left">Back to the survey</LinkButton></PageActions>
      {survey.data && managed(storeId, survey.data) && survey.data.status !== 'closed' && <FollowUpRulesCard storeId={storeId} survey={survey.data} />}
      <Card title="Queue">
        <div className="stack">
          <FilterBar>
            <Select label="Status" value={filters.status} onChange={(e) => setFilters({ status: e.target.value })} options={[{ value: '', label: 'Any status' }, ...FOLLOW_UP_STATUS_OPTIONS]} />
          </FilterBar>
          {body}
          {queue.data && queue.data.total > 0 && <Pagination label="Follow-up pages" page={page} limit={LIMIT} total={queue.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />}
        </div>
      </Card>
      {Dialog && item && <Dialog key={`${open.kind}:${item.id}`} storeId={storeId} surveyId={surveyId} item={item} onClose={close} />}
    </div>
  );
}

/** /feedback/surveys/:id/follow-ups: the follow-up queue of one store survey (TASK-029, backend E16-T16). */
export function FollowUpsPage() {
  const { id } = useParams();
  const canManage = useCanManageSurveys();
  if (!canManage) return <SurveysNotice />;
  return <SurveyScopeGate>{(storeId) => <Queue key={`${storeId}:${id}`} storeId={storeId} surveyId={id} />}</SurveyScopeGate>;
}
