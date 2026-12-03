import { useState } from 'react';
import { Alert, Button, Card, DataTable, EmptyState, ErrorState, FilterBar, LoadingState, TextInput, useUrlFilters } from '@common/components/ui';
import { RequireStore } from '@features/storeconfig';
import { SurveysNotice } from '../components/SurveysNotice.jsx';
import { useBenchmarks, useCanManageSurveys } from '../hooks/useSurveys.js';
import { MIN_OWN_RESPONSES, STANDING_TEXT, metricName, monthText, scoreText, standing, validateKey } from '../utils/benchmarks.js';
import { SURVEYS_OFF, describeSurveyFailure } from '../utils/survey-copy.js';

function MonthsTable({ months }) {
  return (
    <DataTable
      caption="Your score against other stores"
      columns={[
        { id: 'month', header: 'Month', rowHeader: true, cell: (m) => <>{monthText(m.periodMonth)}<p className="text-small text-muted">{metricName(m.metric)}</p></> },
        { id: 'own', header: 'Your score', align: 'end', cell: (m) => (m.storeScore === null || m.storeScore === undefined ? <span className="text-muted">Needs {MIN_OWN_RESPONSES} answers</span> : scoreText(m.storeScore)) },
        { id: 'responses', header: 'Your answers', align: 'end', cell: (m) => m.storeResponses },
        { id: 'p25', header: 'Lower quarter', align: 'end', cell: (m) => scoreText(m.percentiles?.p25) },
        { id: 'p50', header: 'Median', align: 'end', cell: (m) => scoreText(m.percentiles?.p50) },
        { id: 'p75', header: 'Top quarter', align: 'end', cell: (m) => scoreText(m.percentiles?.p75) },
        { id: 'stores', header: 'Stores', align: 'end', cell: (m) => m.percentiles?.storeCount ?? '—' },
        { id: 'standing', header: 'Where you stand', cell: (m) => STANDING_TEXT[standing(m)] ?? '—' },
      ]}
      rows={months}
      getRowId={(m) => `${m.periodMonth}:${m.metric}`}
      getRowLabel={(m) => `${monthText(m.periodMonth)} ${m.metric}`}
    />
  );
}

function Benchmarks({ storeId }) {
  const { filters, setFilters } = useUrlFilters({ benchmarkKey: '', from: '', to: '' });
  const [draft, setDraft] = useState(filters.benchmarkKey);
  const [error, setError] = useState(null);
  const key = filters.benchmarkKey.trim();
  const result = useBenchmarks(storeId, { benchmarkKey: key, from: filters.from, to: filters.to });
  const submit = (event) => {
    event.preventDefault();
    const found = validateKey(draft);
    setError(found);
    if (!found) setFilters({ benchmarkKey: draft.trim() });
  };
  let body = null;
  if (key) {
    if (result.isPending) body = <LoadingState label="Loading the benchmark…" />;
    else if (result.error?.kind === 'not-found') body = <Alert tone="info" title="Surveys are not available">{SURVEYS_OFF}</Alert>;
    else if (result.error?.kind === 'validation') body = <Alert tone="warning">{describeSurveyFailure(result.error)}</Alert>;
    else if (result.error) body = <ErrorState error={result.error} onRetry={() => result.refetch()} />;
    else if (result.data.months.length === 0) {
      body = (
        <EmptyState title="No benchmark for this key yet">
          <p className="text-muted">A month appears only when at least 5 stores each have at least 20 answers to the question. Check the key, or come back after the month closes.</p>
        </EmptyState>
      );
    } else body = <MonthsTable months={result.data.months} />;
  }
  return (
    <div className="stack">
      <Card title="Benchmark">
        <form className="stack" onSubmit={submit} noValidate>
          <p className="text-muted">Compare a scale question with other stores. Your score is shown next to the platform percentiles, never another store&apos;s score. Only questions copied from a platform template carry a benchmark key; it is shown on the survey&apos;s question list.</p>
          <FilterBar>
            <TextInput label="Benchmark key" value={draft} onChange={(e) => setDraft(e.target.value)} error={error} />
            <TextInput type="date" label="From day" value={filters.from} onChange={(e) => setFilters({ from: e.target.value })} />
            <TextInput type="date" label="To day" value={filters.to} onChange={(e) => setFilters({ to: e.target.value })} />
          </FilterBar>
          <div className="form-actions"><Button type="submit" variant="primary">Show benchmark</Button></div>
          <p className="text-small text-muted">Without dates the last 12 months are shown; at most 24 months.</p>
        </form>
      </Card>
      {body && <Card title={key}>{body}</Card>}
    </div>
  );
}

/** /feedback/benchmarks: the store's score against platform percentiles (TASK-029, backend E16-T19). */
export function BenchmarksPage() {
  const canManage = useCanManageSurveys();
  if (!canManage) return <SurveysNotice />;
  return <RequireStore>{(storeId) => <Benchmarks storeId={storeId} />}</RequireStore>;
}
