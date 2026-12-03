import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { PageActions, usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { Alert, Button, Card, EmptyState, ErrorState, LinkButton, LoadingState, UnsavedChangesPrompt, useNotify, useUnsavedChanges } from '@common/components/ui';
import { PublishVersionDialog } from '../components/PublishVersionDialog.jsx';
import { QuestionList, VersionFields } from '../components/QuestionEditor.jsx';
import { QuestionLogic } from '../components/QuestionLogic.jsx';
import { SurveyScopeGate } from '../components/SurveyScopeGate.jsx';
import { SurveysNotice } from '../components/SurveysNotice.jsx';
import { useCanManageSurveys, usePublishSurveyVersion, useSurvey } from '../hooks/useSurveys.js';
import { blankDraft, checkDraft, draftFromVersion, sameDraft, toVersionBody } from '../utils/question-form.js';
import { isPlatformScope, surveyPath, surveysPath } from '../utils/scope.js';
import { describeSurveyFailure, isUnknownOutcome, SURVEYS_OFF } from '../utils/survey-copy.js';

const WARNING_TEXT = {
  nameOrContactWithoutAccountLink: 'This version asks for a name or contact in a survey that does not link answers to the signed-in buyer, so the typed details are the only link.',
};

function initialDraft(survey, template) {
  if (survey.current) return draftFromVersion(survey.current);
  if (template) return draftFromVersion(template);
  return blankDraft();
}

function Editor({ scope, survey, template, refetch, onReload }) {
  usePageTitle(`Questions: ${survey.name}`);
  const [initial] = useState(() => initialDraft(survey, template));
  const [draft, setDraft] = useState(initial);
  // What was on screen when the editor opened: the settings `version` the request carries, and the version it builds on.
  const [base] = useState(() => ({ settingsVersion: survey.version, currentVersion: survey.currentVersion ?? 0 }));
  const [shown, setShown] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [checking, setChecking] = useState(false);
  const [notPublished, setNotPublished] = useState(false);
  const [done, setDone] = useState(false);
  const publish = usePublishSurveyVersion(scope, survey.id);
  const { notify } = useNotify();
  const navigate = useNavigate();
  const openAllowed = survey.trigger === 'always_on' && (survey.audience ?? 'customer') === 'customer';
  const check = checkDraft(draft, { open: openAllowed });
  const dirty = !sameDraft(draft, initial);
  const blocker = useUnsavedChanges(dirty && !done);
  const nextVersion = base.currentVersion + 1;
  const stale = publish.error?.kind === 'conflict' || publish.error?.kind === 'not-found';
  const unknown = isUnknownOutcome(publish.error);
  useEffect(() => {
    if (done) navigate(surveyPath(scope, survey.id));
  }, [done, navigate, scope, survey.id]);

  const finish = (warnings = []) => {
    notify({ tone: warnings.length ? 'warning' : 'success', title: `Version ${nextVersion} published`, body: warnings.map((w) => WARNING_TEXT[w] ?? w).join(' ') || 'New respondents get it. Earlier versions and their answers are unchanged.' });
    setDone(true);
  };
  const submit = (event) => {
    event.preventDefault();
    setShown(true);
    if (check.count > 0) return;
    setNotPublished(false);
    publish.reset();
    setConfirming(true);
  };
  const send = () =>
    publish.mutate(toVersionBody(draft, base.settingsVersion), {
      onSuccess: (published) => finish(published.warnings ?? []),
      onError: (error) => {
        if (!isUnknownOutcome(error)) setConfirming(false);
      },
    });
  // After an unknown outcome: read the survey again. A higher current version means the publish went through.
  const checkVersions = async () => {
    setChecking(true);
    try {
      const fresh = await refetch();
      if ((fresh.data?.currentVersion ?? 0) > base.currentVersion) {
        finish();
        return;
      }
      if (fresh.isError) return;
      publish.reset();
      setNotPublished(true);
    } finally {
      setChecking(false);
    }
  };
  return (
    <form className="stack" onSubmit={submit} noValidate>
      <UnsavedChangesPrompt blocker={blocker} />
      <PageActions><LinkButton to={surveyPath(scope, survey.id)} icon="arrow-left">Back to the survey</LinkButton></PageActions>
      <Alert tone="info" title={base.currentVersion ? `You are writing version ${nextVersion}` : 'You are writing the first version'}>
        {base.currentVersion
          ? `Saving publishes version ${nextVersion} with the questions on this screen. Version ${base.currentVersion} and its answers stay as they are; new respondents get version ${nextVersion}.`
          : 'Publishing makes the survey active. A published version cannot be edited: change it later by publishing a new version.'}
      </Alert>
      {stale && (
        <Alert tone="danger" live="assertive" title="The survey changed since you opened this screen.">
          {describeSurveyFailure(publish.error)} Nothing was published. Reload to see the latest version; the edits on this screen are not kept.
          <div className="inline"><Button onClick={onReload}>Reload the survey</Button></div>
        </Alert>
      )}
      {publish.error && !stale && !unknown && <Alert tone="danger" live="assertive">{describeSurveyFailure(publish.error)}</Alert>}
      {shown && check.count > 0 && <Alert tone="danger" live="assertive" title={`${check.count} thing${check.count === 1 ? '' : 's'} to fix before publishing.`}>Each is marked next to its field.</Alert>}
      <Card title="Respondents and language">
        <VersionFields draft={draft} setDraft={setDraft} check={shown ? check : { rows: {}, general: [] }} openAllowed={openAllowed} localeLocked={Boolean(survey.current || template)} disabled={publish.isPending || unknown} />
      </Card>
      <Card title={`Questions (${draft.questions.length})`}>
        <QuestionList draft={draft} setDraft={setDraft} check={shown ? check : { rows: {}, general: [] }} disabled={publish.isPending || unknown} extras={(ctx) => <QuestionLogic {...ctx} />} />
      </Card>
      <div className="inline">
        <Button type="submit" variant="primary" disabled={publish.isPending || unknown || (!dirty && Boolean(survey.current))}>{base.currentVersion ? `Review and publish version ${nextVersion}` : 'Review and publish version 1'}</Button>
        <LinkButton to={surveyPath(scope, survey.id)}>Cancel</LinkButton>
      </div>
      {(confirming || unknown) && !done && (
        <PublishVersionDialog survey={survey} nextVersion={nextVersion} publish={publish} checking={checking} notPublished={notPublished} onPublish={send} onCheck={checkVersions} onClose={() => !publish.isPending && !checking && !unknown && setConfirming(false)} />
      )}
    </form>
  );
}

function Loader({ scope }) {
  const { id } = useParams();
  const { state } = useLocation();
  const canManage = useCanManageSurveys();
  const survey = useSurvey(scope, id, { enabled: canManage });
  const [round, setRound] = useState(0);
  if (!canManage) return <SurveysNotice />;
  if (survey.isPending) return <LoadingState label="Loading the survey…" />;
  if (survey.error?.kind === 'not-found') {
    return <EmptyState title="Survey not found" actions={<LinkButton to={surveysPath(scope)}>Back to surveys</LinkButton>}><p className="text-muted">It does not exist here. {SURVEYS_OFF}</p></EmptyState>;
  }
  if (survey.error) return <ErrorState error={survey.error} onRetry={() => survey.refetch()} />;
  const data = survey.data;
  const platform = isPlatformScope(scope);
  if (!platform && data.scopeType === 'platform') {
    return <Alert tone="info">This is a platform survey. Its questions are managed by the platform team.</Alert>;
  }
  if (data.status === 'closed') {
    return <EmptyState title="This survey is closed" actions={<LinkButton to={surveyPath(scope, id)}>Back to the survey</LinkButton>}><p className="text-muted">A closed survey cannot get a new version. Start a new survey instead.</p></EmptyState>;
  }
  const reload = async () => {
    await survey.refetch();
    setRound((n) => n + 1);
  };
  // A copy from a template hands its wording over in the router state; it only applies before the first version.
  return <Editor key={`${id}:${round}`} scope={scope} survey={data} template={state?.template} refetch={survey.refetch} onReload={reload} />;
}

/** /feedback/surveys/:id/questions: the whole question list in one editor; saving publishes the next version (TASK-034). */
export function SurveyQuestionsPage() {
  return <SurveyScopeGate>{(scope) => <Loader scope={scope} />}</SurveyScopeGate>;
}

export default SurveyQuestionsPage;
