import { useState } from 'react';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { Badge, Button, DataTable, DateText, EmptyState, LinkButton } from '@common/components/ui';
import { RetireTemplateDialog } from '../components/RetireTemplateDialog.jsx';
import { useSurveyTemplates } from '../hooks/usePlatformSurveys.js';
import { MODE_LABEL, SURVEYS_OFF } from '../utils/survey-copy.js';

/** /system/feedback/survey-templates: every template version stores can start a survey from; a version can be retired (TASK-033, backend E16-T15). */
export function SurveyTemplatesPage() {
  const templates = useSurveyTemplates();
  const [retiring, setRetiring] = useState(null);
  // The first row of each code is its newest version: the one a new version builds on.
  const newest = new Set();
  const seen = new Set();
  for (const t of templates.data ?? []) if (!seen.has(t.code)) { seen.add(t.code); newest.add(`${t.code}:${t.version}`); }
  if (templates.error?.kind === 'not-found') return <EmptyState title="Surveys are not available"><p className="text-muted">{SURVEYS_OFF}</p></EmptyState>;
  return (
    <div className="stack">
      <PageActions><LinkButton to="/system/feedback/survey-templates/new" icon="plus" variant="primary">New template</LinkButton></PageActions>
      <p className="text-muted">Templates a store can start a survey from. Each published version stays; a retired version cannot start new surveys. Retiring is final.</p>
      <DataTable
        caption="Survey templates"
        columns={[
          { id: 'name', header: 'Template', rowHeader: true, cell: (t) => <>{t.name}<p className="text-small text-muted"><code className="text-mono">{t.code}</code></p></> },
          { id: 'version', header: 'Version', align: 'end', cell: (t) => t.version },
          { id: 'status', header: 'Status', cell: (t) => (t.retiredAt ? <Badge tone="neutral">Retired</Badge> : <Badge tone="success">Active</Badge>) },
          { id: 'mode', header: 'Respondents', cell: (t) => MODE_LABEL[t.respondentMode] ?? t.respondentMode },
          { id: 'questions', header: 'Questions', align: 'end', cell: (t) => t.questions?.length ?? 0 },
          { id: 'published', header: 'Published', cell: (t) => <DateText value={t.publishedAt} /> },
          { id: 'action', header: 'Change', cell: (t) => (t.retiredAt ? null : (
            <div className="inline">
              {newest.has(`${t.code}:${t.version}`) && <LinkButton to={`/system/feedback/survey-templates/${encodeURIComponent(t.code)}/versions/new`} icon="pencil-outline">{`New version of ${t.name}`}</LinkButton>}
              <Button onClick={() => setRetiring(t)}>Retire</Button>
            </div>
          )) },
        ]}
        rows={templates.data ?? []}
        getRowId={(t) => `${t.code}:${t.version}`}
        getRowLabel={(t) => `template ${t.name} version ${t.version}`}
        loading={templates.isFetching}
        error={templates.error}
        onRetry={() => templates.refetch()}
        empty={<EmptyState title="No templates yet"><p className="text-muted">Templates appear here once the platform publishes them.</p></EmptyState>}
      />
      {retiring && <RetireTemplateDialog key={`${retiring.code}:${retiring.version}`} template={retiring} onClose={() => setRetiring(null)} />}
    </div>
  );
}
