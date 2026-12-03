import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Alert, Button, EmptyState, ErrorState, LinkButton, LoadingState, RadioGroup, Select, TextInput, useNotify } from '@common/components/ui';
import { SurveyScopeGate } from '../components/SurveyScopeGate.jsx';
import { SurveysNotice } from '../components/SurveysNotice.jsx';
import { SurveySettingsFields } from '../components/SurveySettingsFields.jsx';
import { useCanManageSurveys, useCopySurveyTemplate, useCreateSurvey, useStoreSurveyTemplates } from '../hooks/useSurveys.js';
import { isPlatformScope, surveyPath, surveysPath } from '../utils/scope.js';
import { EMPTY_SETTINGS, NAME_MAX, toCopyBody, toCreateBody, validateSettings } from '../utils/survey-settings.js';
import { copyableTemplates } from '../utils/template-pick.js';
import { describeSurveyFailure, isUnknownOutcome, MODE_LABEL, SURVEYS_OFF } from '../utils/survey-copy.js';

/** After a create the author lands on the question editor: a copy carries the template's wording there. */
const afterCreate = (scope, id) => surveyPath(scope, id, 'questions');

function Scratch({ scope }) {
  const platform = isPlatformScope(scope);
  const [draft, setDraft] = useState(EMPTY_SETTINGS);
  const [shown, setShown] = useState(false);
  const create = useCreateSurvey(scope);
  const navigate = useNavigate();
  const { notify } = useNotify();
  const errors = validateSettings(draft, { platform, mode: 'create' });
  const unknown = isUnknownOutcome(create.error);
  const submit = (event) => {
    event.preventDefault();
    setShown(true);
    if (Object.keys(errors).length) return;
    create.mutate(toCreateBody(draft, { platform }), {
      onSuccess: (survey) => {
        notify({ tone: 'success', title: 'Draft survey created', body: 'Add its questions and publish the first version.' });
        navigate(afterCreate(scope, survey.id));
      },
    });
  };
  return (
    <form className="stack" onSubmit={submit} noValidate>
      <SurveySettingsFields draft={draft} onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))} errors={shown ? errors : {}} platform={platform} mode="create" disabled={create.isPending || unknown} />
      {create.error && !unknown && <Alert tone="danger" live="assertive">{describeSurveyFailure(create.error)}</Alert>}
      {unknown && (
        <Alert tone="warning" live="assertive" title="No answer from the server.">
          The survey may or may not have been created, and creating it again could make a second draft. Check the survey list before you try again.
        </Alert>
      )}
      <div className="inline">
        {unknown ? <LinkButton to={surveysPath(scope)}>Check the survey list</LinkButton> : <Button type="submit" variant="primary" pending={create.isPending} pendingLabel="Creating…">Create draft</Button>}
        {!unknown && <LinkButton to={surveysPath(scope)}>Cancel</LinkButton>}
      </div>
    </form>
  );
}

function FromTemplate({ scope, templates }) {
  const available = copyableTemplates(templates);
  const [code, setCode] = useState(available[0]?.code ?? '');
  const [name, setName] = useState('');
  const [trigger, setTrigger] = useState('post_delivery');
  const [shown, setShown] = useState(false);
  const copy = useCopySurveyTemplate(scope);
  const navigate = useNavigate();
  const { notify } = useNotify();
  const template = available.find((t) => t.code === code);
  const open = template?.respondentMode === 'open';
  const effectiveTrigger = open ? 'always_on' : trigger;
  const nameError = name.trim().length > NAME_MAX ? `Enter at most ${NAME_MAX} characters.` : undefined;
  const unknown = isUnknownOutcome(copy.error);
  if (available.length === 0) {
    return <EmptyState title="No templates to copy"><p className="text-muted">The platform has not published a template yet, or all are retired. Start from scratch instead.</p></EmptyState>;
  }
  const submit = (event) => {
    event.preventDefault();
    setShown(true);
    if (!template || nameError) return;
    copy.mutate(toCopyBody({ code: template.code, version: template.version, name, trigger: effectiveTrigger }), {
      onSuccess: ({ survey, template: copied }) => {
        notify({ tone: 'success', title: 'Draft survey created', body: 'Edit the wording and publish the first version.' });
        navigate(afterCreate(scope, survey.id), { state: { template: copied } });
      },
    });
  };
  return (
    <form className="stack" onSubmit={submit} noValidate>
      <fieldset className="fieldset--plain stack" disabled={copy.isPending || unknown}>
        <Select label="Template" value={code} onChange={(e) => setCode(e.target.value)} options={available.map((t) => ({ value: t.code, label: `${t.name} (version ${t.version})` }))} help={template?.description || undefined} />
        {template && <p className="text-muted">{template.questions?.length ?? 0} questions, {MODE_LABEL[template.respondentMode] ?? template.respondentMode} respondents. You can change the wording, add or remove questions before publishing.</p>}
        <Select label="When it is sent" value={effectiveTrigger} onChange={(e) => setTrigger(e.target.value)} disabled={open} options={[{ value: 'post_delivery', label: 'After delivery' }, { value: 'always_on', label: 'Always on' }]} help={open ? 'An open template needs the always-on trigger.' : undefined} />
        <TextInput label="Name" value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} error={shown ? nameError : undefined} help="Leave empty to use the template's name." />
      </fieldset>
      {copy.error && !unknown && <Alert tone="danger" live="assertive">{describeSurveyFailure(copy.error)}</Alert>}
      {unknown && (
        <Alert tone="warning" live="assertive" title="No answer from the server.">
          The survey may or may not have been created, and copying again could make a second draft. Check the survey list before you try again.
        </Alert>
      )}
      <div className="inline">
        {unknown ? <LinkButton to={surveysPath(scope)}>Check the survey list</LinkButton> : <Button type="submit" variant="primary" pending={copy.isPending} pendingLabel="Creating…">Create draft from template</Button>}
        {!unknown && <LinkButton to={surveysPath(scope)}>Cancel</LinkButton>}
      </div>
    </form>
  );
}

function StoreStart({ scope }) {
  const [start, setStart] = useState('template');
  const templates = useStoreSurveyTemplates(scope);
  let body;
  if (start === 'scratch') body = <Scratch scope={scope} />;
  else if (templates.isPending) body = <LoadingState label="Loading templates…" />;
  else if (templates.error?.kind === 'not-found') body = <EmptyState title="Surveys are not available"><p className="text-muted">{SURVEYS_OFF}</p></EmptyState>;
  else if (templates.error) body = <ErrorState error={templates.error} onRetry={() => templates.refetch()} />;
  else body = <FromTemplate scope={scope} templates={templates.data} />;
  return (
    <div className="stack">
      <RadioGroup legend="How do you want to start?" value={start} onChange={setStart} options={[{ value: 'template', label: 'From a template the platform provides' }, { value: 'scratch', label: 'From scratch' }]} />
      {body}
    </div>
  );
}

function Gate({ scope }) {
  const canManage = useCanManageSurveys();
  if (!canManage) return <SurveysNotice />;
  return (
    <div className="stack">
      <p className="text-muted">A new survey starts as a draft. Add its questions and publish the first version to make it active.</p>
      {isPlatformScope(scope) ? <Scratch scope={scope} /> : <StoreStart scope={scope} />}
    </div>
  );
}

/** /feedback/surveys/new and /system/feedback/surveys/new: create a draft survey (TASK-034 slice 1). */
export function NewSurveyPage() {
  return <SurveyScopeGate>{(scope) => <Gate key={scope} scope={scope} />}</SurveyScopeGate>;
}

export default NewSurveyPage;
