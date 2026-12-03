import { useState } from 'react';
import { Alert, Button, Card, ConfirmDialog, DataTable, DateText, EmptyState, ErrorState, LoadingState, TextInput, useNotify, useUrlFilters } from '@common/components/ui';
import { useAssignSurveyReward, useSurveyRewardAssignments, useUnassignSurveyReward } from '../hooks/usePricing.js';
import { describeRewardFailure } from '../utils/pricing-copy.js';

function AssignForm({ storeId }) {
  const [promotionId, setPromotionId] = useState('');
  const [error, setError] = useState(null);
  const assign = useAssignSurveyReward(storeId);
  const { notify } = useNotify();
  const submit = (event) => {
    event.preventDefault();
    const id = promotionId.trim();
    if (!id) return setError('Enter the promotion ID.');
    setError(null);
    assign.mutate(id, {
      onSuccess: () => {
        setPromotionId('');
        notify({ tone: 'success', title: 'Promotion assigned', body: 'The store can now name it as a survey reward.' });
      },
    });
  };
  return (
    <form className="stack" onSubmit={submit} noValidate>
      <TextInput label="Promotion ID" value={promotionId} onChange={(e) => setPromotionId(e.target.value)} error={error} help="The promotion must be active, not automatic, and have a usage limit: the limit is the reward budget." />
      {assign.error && <Alert tone="danger">{describeRewardFailure(assign.error)}</Alert>}
      <div className="form-actions">
        <Button type="submit" variant="primary" pending={assign.isPending} pendingLabel="Assigning…">Assign to store</Button>
      </div>
    </form>
  );
}

function Assignments({ storeId }) {
  const list = useSurveyRewardAssignments(storeId);
  const unassign = useUnassignSurveyReward(storeId);
  const [target, setTarget] = useState(null);
  const { notify } = useNotify();
  if (list.isPending) return <LoadingState label="Loading assigned promotions…" />;
  if (list.error) return <ErrorState error={list.error} onRetry={() => list.refetch()} />;
  const close = () => { setTarget(null); unassign.reset(); };
  const confirm = () => unassign.mutate(target.promotionId, {
    onSuccess: () => { close(); notify({ tone: 'success', title: 'Promotion unassigned' }); },
    onError: (e) => { if (e?.kind === 'not-found') close(); },
  });
  return (
    <>
      <DataTable
        caption="Promotions assigned for survey rewards"
        columns={[
          { id: 'code', header: 'Promotion', rowHeader: true, cell: (a) => <>{a.code}<p className="text-small text-muted"><code className="text-mono">{a.promotionId}</code></p></> },
          { id: 'budget', header: 'Codes issued', align: 'end', cell: (a) => (a.usageLimit == null ? a.used : `${a.used} / ${a.usageLimit}`) },
          { id: 'assigned', header: 'Assigned', cell: (a) => <DateText value={a.assignedAt} /> },
          { id: 'action', header: 'Change', cell: (a) => <Button onClick={() => setTarget(a)}>Unassign</Button> },
        ]}
        rows={list.data}
        getRowId={(a) => a.promotionId}
        getRowLabel={(a) => `promotion ${a.code}`}
        empty={<EmptyState title="Nothing assigned"><p className="text-muted">This store cannot offer a survey reward until a promotion is assigned.</p></EmptyState>}
      />
      <ConfirmDialog
        open={Boolean(target)}
        title="Unassign this promotion?"
        confirmLabel="Unassign"
        pendingLabel="Unassigning…"
        pending={unassign.isPending}
        onConfirm={confirm}
        onCancel={close}
      >
        <p>The store can no longer give new codes from {target?.code}. Codes already issued stay valid.</p>
        {unassign.error && <Alert tone="danger">{describeRewardFailure(unassign.error)}</Alert>}
      </ConfirmDialog>
    </>
  );
}

/** /system/pricing/survey-rewards: the platform assigns promotions to a store for survey rewards (TASK-029, backend E05-T08). */
export function SurveyRewardAssignmentsPage() {
  const { filters, setFilters } = useUrlFilters({ storeId: '' });
  const [draft, setDraft] = useState(filters.storeId);
  const storeId = filters.storeId.trim();
  return (
    <div className="stack">
      <Card title="Store">
        <form className="stack" onSubmit={(e) => { e.preventDefault(); setFilters({ storeId: draft.trim() }); }}>
          <TextInput label="Store ID" value={draft} onChange={(e) => setDraft(e.target.value)} help="A store may offer only a promotion assigned to it here as a survey reward." />
          <div className="form-actions"><Button type="submit" variant="primary">Show assignments</Button></div>
        </form>
      </Card>
      {storeId && (
        <>
          <Card title="Assigned promotions"><Assignments storeId={storeId} /></Card>
          <Card title="Assign a promotion"><AssignForm storeId={storeId} /></Card>
        </>
      )}
    </div>
  );
}
