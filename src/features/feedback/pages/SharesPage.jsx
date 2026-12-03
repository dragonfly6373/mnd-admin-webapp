import { useState } from 'react';
import { useParams } from 'react-router';
import { PageActions, usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { Badge, Button, Card, DataTable, DateText, EmptyState, ErrorState, LinkButton, LoadingState } from '@common/components/ui';
import { surveyPath } from '../utils/scope.js';
import { SurveyScopeGate } from '../components/SurveyScopeGate.jsx';
import { GrantsDialog, NewShareDialog, RevokeShareDialog, TokenDialog } from '../components/ShareDialogs.jsx';
import { SurveysNotice } from '../components/SurveysNotice.jsx';
import { useCanManageSurveys, useSurvey, useSurveyShares } from '../hooks/useSurveys.js';
import { AUDIENCE_LABEL, RELEASE_LABEL, shareState } from '../utils/share-form.js';
import { SURVEYS_OFF } from '../utils/survey-copy.js';

function Shares({ storeId, surveyId }) {
  const survey = useSurvey(storeId, surveyId);
  const shares = useSurveyShares(storeId, surveyId);
  const [dialog, setDialog] = useState(null); // { kind: 'new' | 'revoke' | 'people', id? }
  const [created, setCreated] = useState(null); // the share returned with its token, kept only while its dialog is open
  usePageTitle(survey.data ? `Results links: ${survey.data.name}` : 'Results links');
  const target = dialog?.id ? shares.data?.find((s) => s.id === dialog.id) : null;
  const close = () => setDialog(null);

  let body;
  if (shares.isPending || survey.isPending) body = <LoadingState label="Loading the links…" />;
  else if (shares.error?.kind === 'not-found' || survey.error?.kind === 'not-found') body = <EmptyState title="Surveys are not available"><p className="text-muted">{SURVEYS_OFF}</p></EmptyState>;
  else if (shares.error) body = <ErrorState error={shares.error} onRetry={() => shares.refetch()} />;
  else {
    body = (
      <DataTable
        caption="Results links"
        columns={[
          { id: 'audience', header: 'Who can open', rowHeader: true, cell: (s) => <>{AUDIENCE_LABEL[s.audience] ?? s.audience}{s.includeFeaturedText && <p className="text-small text-muted">With featured text answers</p>}</> },
          { id: 'release', header: 'Opens', cell: (s) => RELEASE_LABEL[s.release] ?? s.release },
          { id: 'questions', header: 'Questions', cell: (s) => (s.questionKeys ? `${s.questionKeys.length} chosen` : 'All') },
          { id: 'expires', header: 'Expires', cell: (s) => (s.expiresAt ? <DateText value={s.expiresAt} /> : <span className="text-muted">Never</span>) },
          { id: 'state', header: 'State', cell: (s) => { const st = shareState(s); return <Badge tone={st.tone}>{st.label}</Badge>; } },
          { id: 'actions', header: 'Actions', cell: (s) => (
            <div className="inline">
              {s.audience === 'restricted' && <Button onClick={() => setDialog({ kind: 'people', id: s.id })}>People</Button>}
              <Button disabled={Boolean(s.revokedAt)} onClick={() => setDialog({ kind: 'revoke', id: s.id })}>Revoke</Button>
            </div>
          ) },
        ]}
        rows={shares.data}
        getRowId={(s) => s.id}
        getRowLabel={(s) => `${AUDIENCE_LABEL[s.audience] ?? s.audience} link`}
        empty={<EmptyState title="No links yet"><p className="text-muted">Make a link to share the results with the people you choose.</p></EmptyState>}
      />
    );
  }
  return (
    <div className="stack">
      <PageActions><LinkButton to={surveyPath(storeId, surveyId)} icon="arrow-left">Back to the survey</LinkButton></PageActions>
      <Card title="Results links" actions={survey.data && <Button variant="primary" onClick={() => setDialog({ kind: 'new' })}>New link</Button>}>
        <div className="stack">
          <p className="text-muted">A link shares the current version's results without names, contacts or religion. Small groups stay hidden. The token of a new link is shown once.</p>
          {body}
        </div>
      </Card>
      {dialog?.kind === 'new' && survey.data && <NewShareDialog storeId={storeId} survey={survey.data} onClose={close} onCreated={(share) => { close(); setCreated(share); }} />}
      {dialog?.kind === 'revoke' && target && <RevokeShareDialog key={target.id} storeId={storeId} surveyId={surveyId} share={target} onClose={close} />}
      {dialog?.kind === 'people' && target && <GrantsDialog key={target.id} storeId={storeId} surveyId={surveyId} share={target} onClose={close} />}
      {created && <TokenDialog share={created} onClose={() => setCreated(null)} />}
    </div>
  );
}

/** /feedback/surveys/:id/shares: result share links of one store survey (TASK-029, backend E16-T13). */
export function SharesPage() {
  const { id } = useParams();
  const canManage = useCanManageSurveys();
  if (!canManage) return <SurveysNotice />;
  return <SurveyScopeGate>{(storeId) => <Shares key={`${storeId}:${id}`} storeId={storeId} surveyId={id} />}</SurveyScopeGate>;
}
