import { useState } from 'react';
import { useParams } from 'react-router';
import { PageActions, usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { Badge, Button, Card, DataTable, DateText, EmptyState, ErrorState, LinkButton, LoadingState, Pagination, useUrlFilters } from '@common/components/ui';
import { surveyPath } from '../utils/scope.js';
import { SurveyScopeGate } from '../components/SurveyScopeGate.jsx';
import { ResponseDialog } from '../components/ResponseDialog.jsx';
import { FeaturedAnswersCard } from '../components/FeaturedAnswersCard.jsx';
import { SurveysNotice } from '../components/SurveysNotice.jsx';
import { useCanManageSurveys, useSurvey, useSurveyResponses } from '../hooks/useSurveys.js';
import { SURVEYS_OFF } from '../utils/survey-copy.js';

const LIMIT = 20;

function Responses({ storeId, surveyId }) {
  const { filters, setFilters } = useUrlFilters({ page: '0' });
  const page = Number(filters.page) || 0;
  const survey = useSurvey(storeId, surveyId);
  const list = useSurveyResponses(storeId, surveyId, { page, limit: LIMIT });
  const [openId, setOpenId] = useState(null);
  usePageTitle(survey.data ? `Responses: ${survey.data.name}` : 'Responses');
  const summary = openId ? list.data?.rows.find((r) => r.id === openId) : null;

  let body;
  if (list.isPending || survey.isPending) body = <LoadingState label="Loading responses…" />;
  else if (list.error?.kind === 'not-found') body = <EmptyState title="Surveys are not available"><p className="text-muted">{SURVEYS_OFF}</p></EmptyState>;
  else if (list.error) body = <ErrorState error={list.error} onRetry={() => list.refetch()} />;
  else if (list.data.suppressed) body = <EmptyState title="Hidden: too few answers"><p className="text-muted">Responses of a confidential or open survey are listed only after 5 people have answered, so nobody can be picked out.</p></EmptyState>;
  else {
    body = (
      <DataTable
        caption="Responses"
        columns={[
          { id: 'day', header: 'Answered', rowHeader: true, cell: (r) => <DateText value={r.submittedAt ?? r.submittedOn} /> },
          { id: 'version', header: 'Version', cell: (r) => r.surveyVersion },
          { id: 'who', header: 'Respondent', cell: (r) => (r.maskedContact ? <><span>{r.maskedContact}</span></> : <span className="text-muted">{r.authenticated ? 'Signed in' : 'Not shown'}</span>) },
          { id: 'text', header: 'Text answers', cell: (r) => { const n = r.answers.filter((a) => a.text != null).length; return n ? <Badge tone="neutral">{n}</Badge> : <span className="text-muted">None</span>; } },
          { id: 'actions', header: 'Actions', cell: (r) => <Button onClick={() => setOpenId(r.id)}>Open</Button> },
        ]}
        rows={list.data.rows}
        getRowId={(r) => r.id}
        getRowLabel={(r) => `response ${r.id}`}
        empty={<EmptyState title="No responses yet"><p className="text-muted">Answers appear here when people respond.</p></EmptyState>}
      />
    );
  }
  return (
    <div className="stack">
      <PageActions><LinkButton to={surveyPath(storeId, surveyId)} icon="arrow-left">Back to the survey</LinkButton></PageActions>
      <Card title="Responses">
        <div className="stack">
          <p className="text-muted">The contact is masked here. Opening a response shows the name and contact, and is recorded in the audit log.</p>
          {body}
          {list.data && !list.data.suppressed && list.data.total > 0 && <Pagination label="Response pages" page={page} limit={LIMIT} total={list.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />}
        </div>
      </Card>
      {survey.data && <FeaturedAnswersCard storeId={storeId} survey={survey.data} />}
      {summary && survey.data && <ResponseDialog key={summary.id} storeId={storeId} survey={survey.data} summary={summary} onClose={() => setOpenId(null)} />}
    </div>
  );
}

/** /feedback/surveys/:id/responses: the responses of one store survey and featured answers (TASK-029, backend E16-T08, E16-T13). */
export function ResponsesPage() {
  const { id } = useParams();
  const canManage = useCanManageSurveys();
  if (!canManage) return <SurveysNotice />;
  return <SurveyScopeGate>{(storeId) => <Responses key={`${storeId}:${id}`} storeId={storeId} surveyId={id} />}</SurveyScopeGate>;
}
