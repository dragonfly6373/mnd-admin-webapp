import { Card, DataTable, DateText, EmptyState, ErrorState, LoadingState } from '@common/components/ui';
import { useFeaturedAnswers } from '../hooks/useSurveys.js';

/** The label of a question in the survey's default locale, falling back to its key. */
function questionLabel(survey, key) {
  const current = survey?.current;
  const question = current?.questions?.find((q) => q.key === key);
  const label = question?.label;
  return (label && (label[current.defaultLocale] ?? Object.values(label)[0])) || key;
}

/** The featured text answers of one survey, newest first (TASK-033, backend E16-T29). No author is shown: the backend sends none. */
export function FeaturedAnswersCard({ storeId, survey }) {
  const list = useFeaturedAnswers(storeId, survey.id);
  let body;
  if (list.isPending) body = <LoadingState label="Loading featured answers…" />;
  else if (list.error) body = <ErrorState error={list.error} onRetry={() => list.refetch()} />;
  else {
    body = (
      <DataTable
        caption="Featured answers"
        columns={[
          { id: 'text', header: 'Answer', rowHeader: true, cell: (a) => a.text },
          { id: 'question', header: 'Question', cell: (a) => questionLabel(survey, a.questionKey) },
          { id: 'at', header: 'Featured', cell: (a) => <DateText value={a.featuredAt} /> },
        ]}
        rows={list.data}
        getRowId={(a) => `${a.responseId}:${a.questionKey}`}
        getRowLabel={(a) => `featured answer to ${a.questionKey}`}
        empty={<EmptyState title="No featured answers"><p className="text-muted">Open a response and choose “Feature this answer” to list it here.</p></EmptyState>}
      />
    );
  }
  return (
    <Card title="Featured answers">
      <div className="stack">
        <p className="text-muted">Answers you chose to show with the results, from every version of this survey, newest first. They carry no name or contact.</p>
        {body}
      </div>
    </Card>
  );
}
