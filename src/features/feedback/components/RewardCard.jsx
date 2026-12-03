import { useState } from 'react';
import { isApiRequestError } from '@common/api/api-error.js';
import { Alert, Button, Card, ErrorState, LoadingState, Select, TextInput, useNotify } from '@common/components/ui';
import { useAssignedRewardPromotions, useSaveSurveyReward, useSurveyReward } from '../hooks/useSurveys.js';
import { describeSurveyFailure, isUnknownOutcome } from '../utils/survey-copy.js';
import { rewardOptions, toRewardBody, validateReward } from '../utils/reward-form.js';

function RewardForm({ storeId, survey, reward, assigned }) {
  const [draft, setDraft] = useState(reward.promotionId ?? '');
  const [error, setError] = useState(null);
  const save = useSaveSurveyReward(storeId, survey.id);
  const { notify } = useNotify();
  const unknown = isUnknownOutcome(save.error);
  const serverError = isApiRequestError(save.error) ? save.error.fieldErrors.promotionId?.[0] : null;
  const dirty = draft.trim() !== (reward.promotionId ?? '');
  const submit = (event) => {
    event.preventDefault();
    const found = validateReward(draft);
    setError(found.promotionId ?? null);
    if (found.promotionId) return;
    save.mutate(toRewardBody(draft, survey.version), {
      onSuccess: (saved) => {
        setDraft(saved.promotionId ?? '');
        notify({ tone: 'success', title: saved.promotionId ? 'Reward saved' : 'Reward removed', body: saved.promotionId ? 'The survey notice now mentions the reward.' : 'The survey no longer offers a reward.' });
      },
    });
  };
  return (
    <form className="stack" onSubmit={submit} noValidate>
      <p className="text-muted">
        {reward.promotionId
          ? <>This survey rewards signed-in respondents with a code made from promotion <code className="text-mono">{reward.promotionId}</code>.</>
          : 'No reward is set for this survey.'}
      </p>
      <p className="text-muted">
        Name a promotion the platform has assigned to your store for survey rewards. A signed-in respondent gets a code when they submit, whatever they answered, and the survey notice says so; changing the reward makes notices already shown to respondents out of date.
        A reward code works once: it is counted when an order is placed with it. A cancelled order gives the use back; a refund does not. The code is not tied to a customer, so a code that is passed on works for whoever uses it first.
      </p>
      {assigned
        ? <Select label="Reward promotion" value={draft} onChange={(e) => setDraft(e.target.value)} options={rewardOptions(assigned, reward.promotionId)} error={serverError} help={assigned.length === 0 ? 'The platform has not assigned any promotion to your store for survey rewards yet.' : undefined} />
        : <TextInput label="Reward promotion ID" value={draft} onChange={(e) => setDraft(e.target.value)} error={error ?? serverError} help="The list of assigned promotions could not be read, so type the promotion ID. Leave empty for no reward." />}
      {save.error && !unknown && <Alert tone="danger">{describeSurveyFailure(save.error)}</Alert>}
      {unknown && <Alert tone="warning" live="assertive" title="No answer from the server.">The reward may or may not have been saved. Saving again is safe: it sets the same reward.</Alert>}
      <div className="form-actions">
        <Button type="submit" variant="primary" pending={save.isPending} pendingLabel="Saving…" disabled={!dirty && !unknown}>{unknown ? 'Save again' : 'Save reward'}</Button>
        {reward.promotionId && <Button onClick={() => setDraft('')} disabled={save.isPending || draft === ''}>Remove reward</Button>}
      </div>
    </form>
  );
}

/** The reward promotion of one store customer survey (TASK-029, backend E16-T20). */
export function RewardCard({ storeId, survey }) {
  const reward = useSurveyReward(storeId, survey.id);
  const assigned = useAssignedRewardPromotions(storeId);
  let body;
  if (reward.isPending || assigned.isPending) body = <LoadingState label="Loading the reward…" />;
  else if (reward.error) body = <ErrorState error={reward.error} onRetry={() => reward.refetch()} />;
  else body = <RewardForm key={`${survey.version}:${reward.data.promotionId}:${assigned.error ? 'typed' : 'picker'}`} storeId={storeId} survey={survey} reward={reward.data} assigned={assigned.error ? null : assigned.data} />;
  return <Card title="Reward">{body}</Card>;
}
