import { useState } from 'react';
import { Alert, Button, Card, useNotify } from '@common/components/ui';
import { useSurveyExport } from '../hooks/useSurveys.js';
import { describeExportFailure } from '../utils/survey-copy.js';

const KINDS = [
  { kind: 'aggregate', label: 'Download results (CSV)', note: 'Question numbers, with the same hidden small groups as the screen.' },
  { kind: 'responses', label: 'Download responses (CSV)', note: 'One line per response, without names, contact details, religion, customer or order, and with an age band instead of the age.' },
];

/** The two audited CSV downloads for the filters on the page (version and dates only; TASK-029 slice 3). */
export function ExportCard({ storeId, surveyId, filters }) {
  const exporter = useSurveyExport(storeId, surveyId);
  const { notify } = useNotify();
  const [failure, setFailure] = useState(null);
  const run = (kind) => {
    setFailure(null);
    exporter.mutate(
      { kind, params: { version: filters.version, from: filters.from, to: filters.to } },
      {
        onSuccess: (fileName) => notify({ tone: 'success', title: 'Export saved', body: fileName }),
        onError: (error) => setFailure(describeExportFailure(error)),
      },
    );
  };
  return (
    <Card title="Export">
      <div className="stack">
        <Alert tone="info">Every export is recorded in the audit log with who took it and how many rows it held. Use the version and date filters above to choose what is exported.</Alert>
        {failure && <Alert tone="danger">{failure}</Alert>}
        <ul className="stack list-reset">
          {KINDS.map((item) => (
            <li key={item.kind}>
              <Button onClick={() => run(item.kind)} pending={exporter.isPending && exporter.variables?.kind === item.kind} disabled={exporter.isPending} icon="download">{item.label}</Button>
              <p className="text-small text-muted">{item.note}</p>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
