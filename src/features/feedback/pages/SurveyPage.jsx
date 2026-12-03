import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { PageActions, usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { Alert, Badge, Button, Card, DataTable, DateText, EmptyState, ErrorState, KeyValueList, LinkButton, LoadingState, StatusBadge } from '@common/components/ui';
import { isPlatformScope, surveyPath, surveysPath } from '../utils/scope.js';
import { SurveyScopeGate } from '../components/SurveyScopeGate.jsx';
import { RewardCard } from '../components/RewardCard.jsx';
import { ChannelsCard } from '../components/ChannelsCard.jsx';
import { TargetCard } from '../components/TargetCard.jsx';
import { SurveysNotice } from '../components/SurveysNotice.jsx';
import { SurveySettingsDrawer } from '../components/SurveySettingsDrawer.jsx';
import { SurveyStatusDialog } from '../components/SurveyStatusDialog.jsx';
import { useCanManageSurveys, useSurvey } from '../hooks/useSurveys.js';
import { CLOSED_REASON, MODE_LABEL, QUESTION_TYPE, STATUS_MOVES, SURVEY_STATUS, SURVEYS_OFF, TRIGGER_LABEL } from '../utils/survey-copy.js';

const text = (map, locale) => map?.[locale] ?? Object.values(map ?? {})[0] ?? '';
const when = (value, none) => (value ? <DateText value={value} dateStyle="medium" timeStyle="short" /> : <span className="text-muted">{none}</span>);

function QuestionsTable({ version }) {
  const locale = version.defaultLocale;
  const rows = version.questions ?? [];
  return (
    <DataTable
      caption={`Questions in version ${version.version}`}
      columns={[
        { id: 'page', header: 'Page', align: 'end', cell: (q) => q.page ?? 1 },
        { id: 'label', header: 'Question', rowHeader: true, cell: (q) => (
          <>
            {text(q.label, locale)}
            {q.options?.length > 0 && <p className="text-small text-muted">{q.options.map((o) => text(o.label, locale)).join(' · ')}</p>}
            {q.showIf && <p className="text-small text-muted">Shown only when an earlier answer matches.</p>}
          </>
        ) },
        { id: 'type', header: 'Type', cell: (q) => QUESTION_TYPE[q.type] ?? q.type },
        { id: 'required', header: 'Required', cell: (q) => (q.required ? 'Yes' : 'No') },
        { id: 'key', header: 'Key', cell: (q) => (
          <>
            <code className="text-mono">{q.key}</code>
            {q.benchmarkKey && <p className="text-small"><Link to={`/feedback/benchmarks?benchmarkKey=${encodeURIComponent(q.benchmarkKey)}`}>Compare with other stores</Link></p>}
          </>
        ) },
      ]}
      rows={rows}
      getRowId={(q) => q.key}
      getRowLabel={(q) => `question ${q.key}`}
      empty={<EmptyState title="No questions"><p className="text-muted">This version has no questions.</p></EmptyState>}
    />
  );
}

function SurveyDetail({ storeId, survey }) {
  usePageTitle(survey.name);
  const [move, setMove] = useState(null);
  const [editing, setEditing] = useState(false);
  const moves = STATUS_MOVES[survey.status] ?? [];
  const current = survey.current;
  // A platform survey is changed from the platform screens; a store only reads it.
  const platform = isPlatformScope(storeId);
  const managed = platform || survey.scopeType !== 'platform';
  return (
    <div className="stack">
      <PageActions>
        <LinkButton to={surveysPath(storeId)} icon="arrow-left">All surveys</LinkButton>
        <LinkButton to={surveyPath(storeId, survey.id, 'results')} icon="eye-outline">Results</LinkButton>
        {managed && survey.status !== 'closed' && <LinkButton to={surveyPath(storeId, survey.id, 'questions')} icon="pencil-outline" variant="primary">{current ? 'Edit questions' : 'Add questions'}</LinkButton>}
        {managed && <LinkButton to={surveyPath(storeId, survey.id, 'follow-ups')} icon="account-multiple-outline">Follow-ups</LinkButton>}
        {managed && <LinkButton to={surveyPath(storeId, survey.id, 'responses')} icon="message-reply-text-outline">Responses</LinkButton>}
        {managed && <LinkButton to={surveyPath(storeId, survey.id, 'shares')} icon="link-variant">Results links</LinkButton>}
      </PageActions>
      {!managed && <Alert tone="info">This is a platform survey. Its status is managed by the platform team.</Alert>}
      <Card title="Status">
        <div className="stack">
          <p>
            <StatusBadge status={survey.status} map={SURVEY_STATUS} />{' '}
            {survey.open ? <Badge tone="success">Taking answers</Badge> : <Badge tone="neutral">Not taking answers</Badge>}
          </p>
          {!survey.open && survey.closedReason && <p className="text-muted">{CLOSED_REASON[survey.closedReason] ?? survey.closedReason}</p>}
          {managed && (
            <div className="form-actions">
              {moves.map((m) => (
                <Button key={m.to} variant={m.tone === 'danger' ? 'danger' : 'default'} onClick={() => setMove(m)}>{m.label}</Button>
              ))}
              {moves.length === 0 && <p className="text-small text-muted">{survey.status === 'draft' ? 'A draft has no status moves: publishing a version makes it active.' : 'A closed survey cannot be reopened.'}</p>}
            </div>
          )}
        </div>
      </Card>
      <Card title="Settings" actions={managed && survey.status !== 'closed' ? <Button icon="pencil-outline" onClick={() => setEditing(true)}>Edit settings</Button> : undefined}>
        <KeyValueList
          items={[
            { term: 'Sent', value: TRIGGER_LABEL[survey.trigger] ?? survey.trigger },
            { term: 'Audience', value: survey.audience ?? 'customer' },
            { term: 'Sampling rate', value: String(survey.samplingRate) },
            { term: 'Days between invitations to one buyer', value: String(survey.fatigueDays) },
            { term: 'Invitation valid for', value: `${survey.invitationTtlDays} days` },
            { term: 'Opens', value: when(survey.opensAt, 'When first published') },
            { term: 'Due', value: when(survey.closesAt, 'No due date') },
            { term: 'Response limit', value: survey.maxResponses ?? <span className="text-muted">None</span> },
            { term: 'Responses', value: String(survey.responseCount) },
            ...(survey.periodDays ? [{ term: 'Repeats every', value: `${survey.periodDays} days` }] : []),
            { term: 'Created', value: when(survey.createdAt) },
            { term: 'Last changed', value: when(survey.updatedAt) },
          ]}
        />
      </Card>
      <Card title={current ? `Current version ${current.version}` : 'No version published'}>
        {current ? (
          <div className="stack">
            <KeyValueList
              items={[
                { term: 'Respondents', value: MODE_LABEL[current.respondentMode] ?? current.respondentMode },
                { term: 'Default language', value: current.defaultLocale },
                { term: 'Profile fields', value: current.profileFields?.length ? current.profileFields.map((f) => `${f.field} (${f.requirement})`).join(', ') : 'None' },
                { term: 'Published', value: when(current.publishedAt) },
              ]}
            />
            <QuestionsTable version={current} />
          </div>
        ) : (
          <p className="text-muted">The survey is a draft. A version with questions has to be published before buyers see it.</p>
        )}
      </Card>
      {!platform && survey.scopeType !== 'platform' && (survey.audience ?? 'customer') === 'customer' && survey.status !== 'closed' && <TargetCard storeId={storeId} survey={survey} />}
      {!platform && survey.scopeType !== 'platform' && (survey.audience ?? 'customer') === 'customer' && survey.status !== 'closed' && <RewardCard storeId={storeId} survey={survey} />}
      {(platform || (survey.scopeType !== 'platform' && (survey.audience ?? 'customer') === 'customer')) && survey.trigger === 'always_on' && <ChannelsCard storeId={storeId} survey={survey} />}
      {survey.versions?.length > 0 && (
        <Card title="Version history">
          <DataTable
            caption="Published versions"
            columns={[
              { id: 'version', header: 'Version', rowHeader: true, align: 'end', cell: (v) => v.version },
              { id: 'mode', header: 'Respondents', cell: (v) => MODE_LABEL[v.respondentMode] ?? v.respondentMode },
              { id: 'published', header: 'Published', cell: (v) => when(v.publishedAt) },
            ]}
            rows={survey.versions}
            getRowId={(v) => String(v.version)}
            getRowLabel={(v) => `version ${v.version}`}
          />
        </Card>
      )}
      {editing && <SurveySettingsDrawer storeId={storeId} survey={survey} onClose={() => setEditing(false)} />}
      {move && <SurveyStatusDialog storeId={storeId} survey={survey} move={move} onClose={() => setMove(null)} />}
    </div>
  );
}

function Detail({ storeId, surveyId }) {
  const canManage = useCanManageSurveys();
  const survey = useSurvey(storeId, surveyId, { enabled: canManage });
  if (!canManage) return <SurveysNotice />;
  if (survey.isPending) return <LoadingState label="Loading the survey…" />;
  if (survey.error?.kind === 'not-found') {
    return (
      <EmptyState title="Survey not found" actions={<LinkButton to={surveysPath(storeId)}>Back to surveys</LinkButton>}>
        <p className="text-muted">It does not exist in this store. {SURVEYS_OFF}</p>
      </EmptyState>
    );
  }
  if (survey.error) return <ErrorState error={survey.error} onRetry={() => survey.refetch()} />;
  return <SurveyDetail storeId={storeId} survey={survey.data} />;
}

function SurveyRoute({ storeId }) {
  const { id } = useParams();
  return <Detail key={`${storeId}:${id}`} storeId={storeId} surveyId={id} />;
}

/** /feedback/surveys/:id: one survey, its settings, current version and status moves (TASK-029 slice 1). */
export function SurveyPage() {
  return <SurveyScopeGate>{(storeId) => <SurveyRoute storeId={storeId} />}</SurveyScopeGate>;
}

export default SurveyPage;
