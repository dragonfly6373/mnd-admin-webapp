import { Link } from 'react-router';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { DataTable, DateText, EmptyState, LinkButton, Pagination, StatusBadge, useUrlFilters } from '@common/components/ui';
import { SurveyScopeGate } from '../components/SurveyScopeGate.jsx';
import { SURVEYS_OFF, SURVEY_STATUS, TRIGGER_LABEL } from '../utils/survey-copy.js';
import { useCanManageSurveys, useSurveys } from '../hooks/useSurveys.js';
import { SurveysNotice } from '../components/SurveysNotice.jsx';

const LIMIT = 20;

function SurveyTable({ storeId }) {
  const { filters, setFilters } = useUrlFilters({ page: '0' });
  const page = Number(filters.page) || 0;
  const surveys = useSurveys(storeId, { page, limit: LIMIT });
  const off = surveys.error?.kind === 'not-found';
  return (
    <div className="stack">
      <PageActions><LinkButton to="/feedback/surveys/new" icon="plus" variant="primary">New survey</LinkButton></PageActions>
      <p className="text-muted">Surveys ask your buyers questions after an order or at any time. This list shows each survey's status; open one to edit it, pause, resume or close it.</p>
      {off ? (
        <EmptyState title="Surveys are not available">
          <p className="text-muted">{SURVEYS_OFF}</p>
        </EmptyState>
      ) : (
        <DataTable
          caption="Surveys"
          columns={[
            { id: 'name', header: 'Survey', rowHeader: true, cell: (s) => <Link to={`/feedback/surveys/${encodeURIComponent(s.id)}`}>{s.name}</Link> },
            { id: 'status', header: 'Status', cell: (s) => <StatusBadge status={s.status} map={SURVEY_STATUS} /> },
            { id: 'trigger', header: 'Sent', cell: (s) => TRIGGER_LABEL[s.trigger] ?? s.trigger },
            { id: 'version', header: 'Version', align: 'end', cell: (s) => s.currentVersion ?? '—' },
            { id: 'closes', header: 'Due', cell: (s) => (s.closesAt ? <DateText value={s.closesAt} /> : <span className="text-muted">No due date</span>) },
            { id: 'created', header: 'Created', cell: (s) => <DateText value={s.createdAt} /> },
          ]}
          rows={surveys.data?.rows ?? []}
          getRowLabel={(s) => `survey ${s.name}`}
          loading={surveys.isFetching}
          error={surveys.error}
          onRetry={() => surveys.refetch()}
          empty={
            <EmptyState title="No surveys yet">
              <p className="text-muted">Surveys appear here once they are created.</p>
            </EmptyState>
          }
        />
      )}
      {surveys.data && surveys.data.total > 0 && <Pagination label="Survey pages" page={page} limit={LIMIT} total={surveys.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />}
    </div>
  );
}

function Gate({ storeId }) {
  const canManage = useCanManageSurveys();
  return canManage ? <SurveyTable storeId={storeId} /> : <SurveysNotice />;
}

/** /feedback/surveys: the store's surveys (TASK-029 slice 1, backend E16-T08). Needs feedback.surveys.manage. */
export function SurveysPage() {
  return <SurveyScopeGate>{(storeId) => <Gate key={storeId} storeId={storeId} />}</SurveyScopeGate>;
}

export default SurveysPage;
