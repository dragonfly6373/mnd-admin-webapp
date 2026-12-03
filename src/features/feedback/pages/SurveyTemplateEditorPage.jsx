import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { PageActions, usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { Alert, Button, Card, EmptyState, ErrorState, LinkButton, LoadingState, TextArea, TextInput, UnsavedChangesPrompt, useNotify, useUnsavedChanges } from '@common/components/ui';
import { PublishTemplateDialog } from '../components/PublishTemplateDialog.jsx';
import { QuestionList, VersionFields } from '../components/QuestionEditor.jsx';
import { QuestionLogic } from '../components/QuestionLogic.jsx';
import { usePublishSurveyTemplate, useSurveyTemplates } from '../hooks/usePlatformSurveys.js';
import { blankDraft, checkDraft, draftFromVersion, sameDraft, toVersionBody } from '../utils/question-form.js';
import { describeSurveyFailure, isUnknownOutcome, SURVEYS_OFF } from '../utils/survey-copy.js';

const TEMPLATES = '/system/feedback/survey-templates';
const CODE = /^[a-z][a-z0-9_]{1,39}$/;
const NAME_MAX = 150;
const DESCRIPTION_MAX = 500;
const NO_CHECK = { rows: {}, general: [] };

/** The newest version of a template code in the list (the list is by code, then newest first). */
const latestOf = (list, code) => (list ?? []).find((t) => t.code === code);

function Editor({ code, latest, refetch }) {
  const creating = !code;
  usePageTitle(creating ? 'New survey template' : `New version of ${code}`);
  const [initial] = useState(() => (latest ? draftFromVersion(latest, { lockBenchmark: false }) : blankDraft()));
  const [draft, setDraft] = useState(initial);
  const [meta, setMeta] = useState(() => ({ code: code ?? '', name: latest?.name ?? '', description: latest?.description ?? '' }));
  const [baseMeta] = useState(meta);
  const [baseVersion] = useState(latest?.version ?? 0);
  const [shown, setShown] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [checking, setChecking] = useState(false);
  const [notPublished, setNotPublished] = useState(false);
  const [done, setDone] = useState(null);
  const publish = usePublishSurveyTemplate();
  const { notify } = useNotify();
  const navigate = useNavigate();
  const check = checkDraft(draft, { open: true, template: true });
  const metaErrors = {};
  if (creating && !CODE.test(meta.code)) metaErrors.code = 'Use 2 to 40 characters: a lower-case letter, then letters, digits or _.';
  if (!meta.name.trim() || meta.name.trim().length > NAME_MAX) metaErrors.name = `Enter a name of 1 to ${NAME_MAX} characters.`;
  if (meta.description.length > DESCRIPTION_MAX) metaErrors.description = `Use at most ${DESCRIPTION_MAX} characters.`;
  const problems = check.count + Object.keys(metaErrors).length;
  const dirty = !sameDraft(draft, initial) || meta.code !== baseMeta.code || meta.name !== baseMeta.name || meta.description !== baseMeta.description;
  const blocker = useUnsavedChanges(dirty && !done);
  const nextVersion = baseVersion + 1;
  const targetCode = creating ? meta.code : code;
  const unknown = isUnknownOutcome(publish.error);
  const stale = !unknown && (publish.error?.kind === 'conflict' || publish.error?.kind === 'not-found');
  useEffect(() => {
    if (done) navigate(TEMPLATES);
  }, [done, navigate]);

  const finish = () => {
    notify({ tone: 'success', title: creating ? `Template ${targetCode} published` : `Version ${nextVersion} of ${targetCode} published`, body: 'Stores can start new surveys from it. Surveys already copied are unchanged.' });
    setDone(true);
  };
  const submit = (event) => {
    event.preventDefault();
    setShown(true);
    if (problems > 0) return;
    setNotPublished(false);
    publish.reset();
    setConfirming(true);
  };
  const send = () => {
    const body = { ...toVersionBody(draft, null), name: meta.name.trim(), description: meta.description.trim() || undefined };
    publish.mutate(creating ? { code: null, body: { ...body, code: meta.code } } : { code, body }, {
      onSuccess: finish,
      onError: (error) => {
        if (!isUnknownOutcome(error)) setConfirming(false);
      },
    });
  };
  // After an unknown outcome: read the template list again. The new version (or code) in it means the publish went through.
  const checkList = async () => {
    setChecking(true);
    try {
      const fresh = await refetch();
      if (fresh.isError) return;
      const now = latestOf(fresh.data, targetCode);
      if (now && now.version > baseVersion) {
        finish();
        return;
      }
      publish.reset();
      setNotPublished(true);
    } finally {
      setChecking(false);
    }
  };
  const busy = publish.isPending || unknown;
  const hide = shown ? check : NO_CHECK;
  return (
    <form className="stack" onSubmit={submit} noValidate>
      <UnsavedChangesPrompt blocker={blocker} />
      <PageActions><LinkButton to={TEMPLATES} icon="arrow-left">All templates</LinkButton></PageActions>
      <Alert tone="info" title={creating ? 'You are writing version 1 of a new template' : `You are writing version ${nextVersion} of ${code}`}>
        A template is a starting point stores copy into their own surveys. {creating ? 'Publishing makes it available to every store.' : `Version ${baseVersion} stays available until you retire it; surveys already copied do not change.`}
      </Alert>
      {stale && <Alert tone="danger" live="assertive" title="Nothing was published.">{describeSurveyFailure(publish.error)}</Alert>}
      {publish.error && !stale && !unknown && <Alert tone="danger" live="assertive">{describeSurveyFailure(publish.error)}</Alert>}
      {shown && problems > 0 && <Alert tone="danger" live="assertive" title={`${problems} thing${problems === 1 ? '' : 's'} to fix before publishing.`}>Each is marked next to its field.</Alert>}
      <Card title="Template">
        <fieldset className="fieldset--plain stack" disabled={busy}>
          <div className="form-grid">
            <TextInput label="Code" value={meta.code} maxLength={40} disabled={!creating} onChange={(e) => setMeta((m) => ({ ...m, code: e.target.value }))} error={shown ? metaErrors.code : undefined} help={creating ? 'Stores and results refer to the template by this code. It cannot be changed.' : 'The code of this template.'} required />
            <TextInput label="Name" value={meta.name} maxLength={NAME_MAX} onChange={(e) => setMeta((m) => ({ ...m, name: e.target.value }))} error={shown ? metaErrors.name : undefined} required />
          </div>
          <TextArea label="Description" rows={2} value={meta.description} maxLength={DESCRIPTION_MAX} onChange={(e) => setMeta((m) => ({ ...m, description: e.target.value }))} error={shown ? metaErrors.description : undefined} help="Shown to stores when they pick a template." />
        </fieldset>
      </Card>
      <Card title="Respondents and language">
        <VersionFields draft={draft} setDraft={setDraft} check={hide} openAllowed localeLocked={Boolean(latest)} disabled={busy} />
      </Card>
      <Card title={`Questions (${draft.questions.length})`}>
        <QuestionList draft={draft} setDraft={setDraft} check={hide} template disabled={busy} extras={(ctx) => <QuestionLogic {...ctx} />} />
      </Card>
      <div className="inline">
        <Button type="submit" variant="primary" disabled={busy || (!creating && !dirty)}>{creating ? 'Review and publish template' : `Review and publish version ${nextVersion}`}</Button>
        <LinkButton to={TEMPLATES}>Cancel</LinkButton>
      </div>
      {(confirming || unknown) && !done && (
        <PublishTemplateDialog code={targetCode} nextVersion={nextVersion} publish={publish} checking={checking} notPublished={notPublished} onPublish={send} onCheck={checkList} onClose={() => !publish.isPending && !checking && !unknown && setConfirming(false)} />
      )}
    </form>
  );
}

function Loader() {
  const { code } = useParams();
  const templates = useSurveyTemplates();
  if (!code) return <Editor key="new" refetch={templates.refetch} />;
  if (templates.isPending) return <LoadingState label="Loading the template…" />;
  if (templates.error?.kind === 'not-found') return <EmptyState title="Surveys are not available"><p className="text-muted">{SURVEYS_OFF}</p></EmptyState>;
  if (templates.error) return <ErrorState error={templates.error} onRetry={() => templates.refetch()} />;
  const latest = latestOf(templates.data, code);
  if (!latest) return <EmptyState title="Template not found" actions={<LinkButton to={TEMPLATES}>Back to templates</LinkButton>}><p className="text-muted">There is no template with the code {code}.</p></EmptyState>;
  if (latest.retiredAt) return <EmptyState title="This template is retired" actions={<LinkButton to={TEMPLATES}>Back to templates</LinkButton>}><p className="text-muted">A retired template cannot get a new version. Create a new template instead.</p></EmptyState>;
  return <Editor key={`${code}:${latest.version}`} code={code} latest={latest} refetch={templates.refetch} />;
}

/** /system/feedback/survey-templates/new and …/{code}/versions/new: publish a template or its next version (TASK-034 slice 4). */
export function SurveyTemplateEditorPage() {
  return <Loader />;
}

export default SurveyTemplateEditorPage;
