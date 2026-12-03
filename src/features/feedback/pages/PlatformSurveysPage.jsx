import { Link } from 'react-router';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { DataTable, DateText, EmptyState, LinkButton, Pagination, StatusBadge, useUrlFilters } from '@common/components/ui';
import { usePlatformSurveys } from '../hooks/usePlatformSurveys.js';
import { SURVEYS_OFF, SURVEY_STATUS, TRIGGER_LABEL } from '../utils/survey-copy.js';

const LIMIT = 20;

/** /system/feedback/surveys: the platform's own surveys (TASK-029, backend E16-T10). */
export function PlatformSurveysPage() {
  const { filters, setFilters } = useUrlFilters({ page: '0' });
  const page = Number(filters.page) || 0;
  const surveys = usePlatformSurveys({ page, limit: LIMIT });
  if (surveys.error?.kind === 'not-found') return <EmptyState title="Surveys are not available"><p className="text-muted">{SURVEYS_OFF}</p></EmptyState>;
  return (
    <div className="stack">
      <PageActions><LinkButton to="/system/feedback/surveys/new" icon="plus" variant="primary">New survey</LinkButton></PageActions>
      <p className="text-muted">Surveys the platform runs itself, for example with store staff. Open one for its status, results, responses, follow-ups and links.</p>
      <DataTable
        caption="Platform surveys"
        columns={[
          { id: 'name', header: 'Survey', rowHeader: true, cell: (s) => <Link to={`/system/feedback/surveys/${encodeURIComponent(s.id)}`}>{s.name}</Link> },
          { id: 'audience', header: 'Audience', cell: (s) => s.audience ?? '—' },
          { id: 'status', header: 'Status', cell: (s) => <StatusBadge status={s.status} map={SURVEY_STATUS} /> },
          { id: 'trigger', header: 'Sent', cell: (s) => TRIGGER_LABEL[s.trigger] ?? s.trigger },
          { id: 'version', header: 'Version', align: 'end', cell: (s) => s.currentVersion ?? '—' },
          { id: 'closes', header: 'Due', cell: (s) => (s.closesAt ? <DateText value={s.closesAt} /> : <span className="text-muted">No due date</span>) },
          { id: 'created', header: 'Created', cell: (s) => <DateText value={s.createdAt} /> },
        ]}
        rows={surveys.data?.rows ?? []}
        getRowId={(s) => s.id}
        getRowLabel={(s) => `platform survey ${s.name}`}
        loading={surveys.isFetching}
        error={surveys.error}
        onRetry={() => surveys.refetch()}
        empty={<EmptyState title="No platform surveys yet"><p className="text-muted">Surveys appear here once the platform creates them.</p></EmptyState>}
      />
      {surveys.data && surveys.data.total > 0 && <Pagination label="Platform survey pages" page={page} limit={LIMIT} total={surveys.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />}
    </div>
  );
}
