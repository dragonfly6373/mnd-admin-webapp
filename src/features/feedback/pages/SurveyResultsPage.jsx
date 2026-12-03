import { Link, useParams } from 'react-router';
import { PageActions, usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { Alert, Card, Checkbox, DataTable, DateText, EmptyState, ErrorState, FilterBar, KeyValueList, LinkButton, LoadingState, Select, TextInput, useUrlFilters } from '@common/components/ui';
import { surveyPath, surveysPath } from '../utils/scope.js';
import { SurveyScopeGate } from '../components/SurveyScopeGate.jsx';
import { ExportCard } from '../components/ExportCard.jsx';
import { SurveysNotice } from '../components/SurveysNotice.jsx';
import { useCanManageSurveys, useSurvey, useSurveyResults } from '../hooks/useSurveys.js';
import { SURVEYS_OFF, describeSurveyFailure } from '../utils/survey-copy.js';
import { GROUP_BY_OPTIONS, INTERVAL_OPTIONS, SUPPRESSED_TEXT, distributionText, headline, labelFor, resultsParams, typeName } from '../utils/survey-results.js';

function QuestionTable({ caption, questions, version }) {
  return (
    <DataTable
      caption={caption}
      columns={[
        { id: 'question', header: 'Question', rowHeader: true, cell: (q) => <>{labelFor(version, q.key)}<p className="text-small text-muted">{typeName(q.type)} · <code className="text-mono">{q.key}</code></p></> },
        { id: 'answered', header: 'Answers', align: 'end', cell: (q) => (q.suppressed || q.answered == null ? '—' : q.answered) },
        { id: 'headline', header: 'Result', cell: (q) => headline(q) },
        { id: 'distribution', header: 'Spread', cell: (q) => (q.suppressed ? '' : distributionText(q.distribution)) },
      ]}
      rows={questions ?? []}
      getRowId={(q) => q.key}
      getRowLabel={(q) => `question ${q.key}`}
      empty={<EmptyState title="No questions"><p className="text-muted">No question numbers in this result.</p></EmptyState>}
    />
  );
}

function Summary({ result }) {
  return (
    <KeyValueList
      items={[
        { term: 'Version', value: String(result.surveyVersion) },
        { term: 'Respondents', value: result.respondentMode },
        { term: 'Dates', value: `${result.from ?? 'first answer'} to ${result.to ?? 'today'}` },
        { term: 'Responses', value: result.suppressed ? SUPPRESSED_TEXT : String(result.responseCount ?? 0) },
        ...(result.unauthenticatedCount ? [{ term: 'Without a sign-in', value: String(result.unauthenticatedCount) }] : []),
      ]}
    />
  );
}

function ProfileTable({ profile }) {
  const rows = profile.flatMap((p) => p.buckets.map((b) => ({ id: `${p.field}:${b.value}`, field: p.field, ...b })));
  return (
    <DataTable
      caption="Who answered"
      columns={[
        { id: 'field', header: 'Field', rowHeader: true, cell: (r) => r.field },
        { id: 'value', header: 'Value', cell: (r) => r.value },
        { id: 'count', header: 'Responses', align: 'end', cell: (r) => (r.suppressed || r.count == null ? 'hidden' : r.count) },
      ]}
      rows={rows}
      getRowId={(r) => r.id}
      getRowLabel={(r) => `${r.field} ${r.value}`}
    />
  );
}

function Trend({ trend, version }) {
  const keys = [...new Set(trend.flatMap((t) => t.questions.map((q) => q.key)))];
  return (
    <DataTable
      caption="Results by period"
      columns={[
        { id: 'period', header: 'Period starting', rowHeader: true, cell: (t) => <DateText value={t.periodStart} dateStyle="medium" /> },
        { id: 'count', header: 'Responses', align: 'end', cell: (t) => (t.suppressed ? 'hidden' : t.responseCount) },
        ...keys.map((key) => ({
          id: key,
          header: labelFor(version, key),
          cell: (t) => {
            if (t.suppressed) return SUPPRESSED_TEXT;
            const q = t.questions.find((item) => item.key === key);
            return q ? headline(q) : '—';
          },
        })),
      ]}
      rows={trend}
      getRowId={(t) => t.periodStart}
      getRowLabel={(t) => `period starting ${t.periodStart}`}
    />
  );
}

function Results({ storeId, survey, filters }) {
  const params = resultsParams({ ...filters, includeFlagged: filters.includeFlagged !== 'no' });
  const query = useSurveyResults(storeId, survey.id, params);
  if (query.isPending) return <LoadingState label="Loading the results…" />;
  if (query.error?.kind === 'validation' || query.error?.kind === 'not-found') {
    return <Alert tone="warning">{describeSurveyFailure(query.error)}</Alert>;
  }
  if (query.error) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  const result = query.data;
  const version = survey.versions?.length && survey.current?.version === result.surveyVersion ? survey.current : undefined;
  return (
    <div className="stack">
      <Card title="Summary"><Summary result={result} /></Card>
      {result.suppressed ? (
        <Alert tone="info">There are too few responses to show numbers without identifying people. Numbers appear once at least 5 people have answered.</Alert>
      ) : (
        <>
          <Card title="Questions"><QuestionTable caption="Question results" questions={result.questions} version={version} /></Card>
          {result.profile?.length > 0 && <Card title="Who answered"><ProfileTable profile={result.profile} /></Card>}
        </>
      )}
      {result.groups?.length > 0 && result.groups.map((g) => (
        <Card key={g.value} title={`${g.groupBy}: ${g.value}`}>
          {g.suppressed ? <p className="text-muted">{SUPPRESSED_TEXT}</p> : (
            <div className="stack">
              <p className="text-muted">{g.responseCount} responses</p>
              <QuestionTable caption={`Results for ${g.groupBy} ${g.value}`} questions={g.questions} version={version} />
            </div>
          )}
        </Card>
      ))}
      {result.trend?.length > 0 && <Card title="Trend"><Trend trend={result.trend} version={version} /></Card>}
      {result.comparison && (
        <Card title={`Compared with version ${result.comparison.surveyVersion}`}>
          <div className="stack">
            <Summary result={result.comparison} />
            {result.comparison.suppressed
              ? <p className="text-muted">{SUPPRESSED_TEXT}</p>
              : <QuestionTable caption={`Version ${result.comparison.surveyVersion} results`} questions={result.comparison.questions} version={undefined} />}
          </div>
        </Card>
      )}
    </div>
  );
}

function ResultsView({ storeId, surveyId }) {
  const canManage = useCanManageSurveys();
  const survey = useSurvey(storeId, surveyId, { enabled: canManage });
  const { filters, setFilters } = useUrlFilters({ version: '', from: '', to: '', groupBy: '', interval: '', compareVersion: '', includeFlagged: '' });
  usePageTitle(survey.data ? `Results: ${survey.data.name}` : 'Survey results');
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
  const versions = (survey.data.versions ?? []).map((v) => ({ value: String(v.version), label: `Version ${v.version}` }));
  return (
    <div className="stack">
      <PageActions>
        <LinkButton to={surveyPath(storeId, surveyId)} icon="arrow-left">Back to the survey</LinkButton>
      </PageActions>
      <p className="text-muted">Numbers follow the survey's privacy rules: small groups are hidden. <Link to={surveysPath(storeId)}>All surveys</Link></p>
      <FilterBar label="Result filters">
        <Select label="Version" value={filters.version} onChange={(e) => setFilters({ version: e.target.value })} options={[{ value: '', label: 'Current version' }, ...versions]} />
        <Select label="Compare with" value={filters.compareVersion} onChange={(e) => setFilters({ compareVersion: e.target.value })} options={[{ value: '', label: 'No comparison' }, ...versions]} />
        <TextInput type="date" label="From day" value={filters.from} onChange={(e) => setFilters({ from: e.target.value })} />
        <TextInput type="date" label="To day" value={filters.to} onChange={(e) => setFilters({ to: e.target.value })} />
        <Select label="Break down by" value={filters.groupBy} onChange={(e) => setFilters({ groupBy: e.target.value })} options={GROUP_BY_OPTIONS} />
        <Select label="Trend" value={filters.interval} onChange={(e) => setFilters({ interval: e.target.value })} options={INTERVAL_OPTIONS} />
        <Checkbox label="Include answers flagged as too fast or repetitive" checked={filters.includeFlagged !== 'no'} onChange={(e) => setFilters({ includeFlagged: e.target.checked ? '' : 'no' })} />
      </FilterBar>
      <Results storeId={storeId} survey={survey.data} filters={filters} />
      <ExportCard storeId={storeId} surveyId={surveyId} filters={filters} />
    </div>
  );
}

function ResultsRoute({ storeId }) {
  const { id } = useParams();
  return <ResultsView key={`${storeId}:${id}`} storeId={storeId} surveyId={id} />;
}

/** /feedback/surveys/:id/results: aggregated results with breakdown, trend and version comparison (TASK-029 slice 2). */
export function SurveyResultsPage() {
  return <SurveyScopeGate>{(storeId) => <ResultsRoute storeId={storeId} />}</SurveyScopeGate>;
}

export default SurveyResultsPage;
