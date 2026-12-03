import { useState } from 'react';
import { Alert, Button, Card, ErrorState, LoadingState, Select, TextInput, useNotify } from '@common/components/ui';
import { useFollowUpRules, useSaveFollowUpRules } from '../hooks/useSurveys.js';
import { MAX_RULES, OP_OPTIONS, blankRule, rulesChanged, scaleQuestions, toEditorRules, toRulesBody, validateRules } from '../utils/follow-up-rules.js';
import { describeSurveyFailure, isUnknownOutcome } from '../utils/survey-copy.js';

function RulesForm({ storeId, survey, saved, onReload }) {
  const questions = scaleQuestions(survey);
  const [rules, setRules] = useState(() => toEditorRules(saved.rules));
  const [errors, setErrors] = useState({});
  const save = useSaveFollowUpRules(storeId, survey.id);
  const { notify } = useNotify();
  const unknown = isUnknownOutcome(save.error);
  const label = (q) => q.label?.[survey.current.defaultLocale] ?? q.key;
  const edit = (id, patch) => setRules((all) => all.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const dirty = rulesChanged(rules, saved.rules);
  const submit = (event) => {
    event.preventDefault();
    const found = validateRules(rules, questions);
    setErrors(found);
    if (Object.keys(found).length) return;
    save.mutate(toRulesBody(rules, saved.version), {
      onSuccess: () => notify({ tone: 'success', title: 'Rules saved', body: 'New answers that match open a follow-up. Answers already given are not checked again.' }),
    });
  };
  return (
    <form className="stack" onSubmit={submit} noValidate>
      <p className="text-muted">A rule opens a follow-up when a respondent's answer to a scale question matches. Saving replaces all the rules. Only new answers are checked.</p>
      {questions.length === 0 && <Alert tone="info">This version has no scale question (NPS, CSAT, effort or rating), so there is nothing to base a rule on.</Alert>}
      {errors._list && <Alert tone="danger">{errors._list}</Alert>}
      {rules.map((r, index) => (
        <fieldset key={r.id} className="stack">
          <legend>Rule {index + 1}</legend>
          <TextInput label="Name" value={r.key} onChange={(e) => edit(r.id, { key: e.target.value })} error={errors[r.id]?.key} maxLength={40} help="Shown in the queue, such as low_nps." />
          <Select label="When the answer to" value={r.questionKey} onChange={(e) => edit(r.id, { questionKey: e.target.value })} error={errors[r.id]?.questionKey} options={[{ value: '', label: 'Pick a question' }, ...questions.map((q) => ({ value: q.key, label: label(q) }))]} />
          <Select label="Condition" value={r.op} onChange={(e) => edit(r.id, { op: e.target.value })} options={OP_OPTIONS} />
          <TextInput label="Score" inputMode="numeric" value={r.value} onChange={(e) => edit(r.id, { value: e.target.value })} error={errors[r.id]?.value} />
          <div><Button onClick={() => setRules((all) => all.filter((x) => x.id !== r.id))}>{`Remove rule ${index + 1}`}</Button></div>
        </fieldset>
      ))}
      {save.error && !unknown && <Alert tone="danger">{describeSurveyFailure(save.error)}</Alert>}
      {unknown && <Alert tone="warning" live="assertive" title="No answer from the server.">The rules may or may not have been saved. Reload to see what is saved before you try again: sending the same rules twice is refused.</Alert>}
      <div className="form-actions">
        {!unknown && <Button type="submit" variant="primary" pending={save.isPending} pendingLabel="Saving…" disabled={!dirty}>Save rules</Button>}
        {unknown && <Button onClick={() => { save.reset(); onReload(); }}>Reload the saved rules</Button>}
        <Button disabled={rules.length >= MAX_RULES || questions.length === 0} onClick={() => setRules((all) => [...all, blankRule(questions[0]?.key)])}>Add rule</Button>
      </div>
    </form>
  );
}

/** The follow-up rules of one store customer survey (TASK-029, backend E16-T16). */
export function FollowUpRulesCard({ storeId, survey }) {
  const rules = useFollowUpRules(storeId, survey.id);
  let body;
  if (rules.isPending) body = <LoadingState label="Loading the rules…" />;
  else if (rules.error) body = <ErrorState error={rules.error} onRetry={() => rules.refetch()} />;
  else body = <RulesForm key={`${rules.data.version}:${rules.dataUpdatedAt}`} storeId={storeId} survey={survey} saved={rules.data} onReload={() => rules.refetch()} />;
  return <Card title="Follow-up rules">{body}</Card>;
}
