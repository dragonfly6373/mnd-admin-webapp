import { useState } from 'react';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { isApiRequestError } from '@common/api/api-error.js';
import { Alert, Badge, Button, Card, ConfirmDialog, DataTable, DateText, EmptyState, FormErrorSummary, LinkButton, TextInput, useNotify } from '@common/components/ui';
import { RequireStore } from '@features/storeconfig';
import { StallOnlyGate, useStallReadsEnabled } from '../components/StallOnlyGate.jsx';
import { useCanManageStall, useDeleteOperatingDay, useOperatingDays, usePutOperatingDay } from '../hooks/useLocalMarket.js';
import { canChangeDay, checkOperatingDay, DAY_FEE_STATUS, timeOf } from '../utils/operating-day.js';
import { describeStallFailure, isUnknownOutcome } from '../utils/stall-copy.js';

const EMPTY = { date: '', opening: '06:00', closing: '21:00' };
const fieldIds = { date: 'day-date', opening: 'day-opening', closing: 'day-closing' };
const labels = { date: 'Date', opening: 'Opens at', closing: 'Closes at' };

function DayForm({ storeId, draft, setDraft }) {
  const put = usePutOperatingDay(storeId);
  const { notify } = useNotify();
  const [clientErrors, setClientErrors] = useState(null);
  const failure = isApiRequestError(put.error) ? put.error : null;
  const unknown = isUnknownOutcome(put.error);
  const set = (key) => (event) => setDraft((d) => ({ ...d, [key]: event.target.value }));
  const submit = (event) => {
    event.preventDefault();
    const checked = checkOperatingDay(draft);
    if (checked.errors) { setClientErrors({ formErrors: [], fieldErrors: Object.fromEntries(Object.entries(checked.errors).map(([k, v]) => [k, [v]])) }); return; }
    setClientErrors(null);
    put.mutate(checked.body, { onSuccess: (day) => notify({ tone: 'success', title: `${day.date} saved` }) });
  };
  return (
    <form className="stack" onSubmit={submit} noValidate aria-label="Operating day">
      {failure && !unknown && <Alert tone="danger" live="assertive">{describeStallFailure(failure, 'profile')}</Alert>}
      {unknown && <Alert tone="warning" live="assertive" title="No answer from the server.">The day may have been saved. Look at the list, then save it again if it is missing: saving twice is safe.</Alert>}
      <FormErrorSummary error={clientErrors} fieldIds={fieldIds} labels={labels} />
      <div className="form-grid">
        <TextInput id={fieldIds.date} type="date" label="Date" required value={draft.date} onChange={set('date')} error={clientErrors?.fieldErrors.date?.[0]} help="Today up to 30 days ahead." />
        <TextInput id={fieldIds.opening} type="time" label="Opens at" required value={draft.opening} onChange={set('opening')} error={clientErrors?.fieldErrors.opening?.[0]} />
        <TextInput id={fieldIds.closing} type="time" label="Closes at" required value={draft.closing} onChange={set('closing')} error={clientErrors?.fieldErrors.closing?.[0]} help="Local time of the market." />
      </div>
      <div><Button type="submit" variant="primary" pending={put.isPending} pendingLabel="Saving…">Save day</Button></div>
    </form>
  );
}

function Calendar({ storeId }) {
  const days = useOperatingDays(storeId, {}, { enabled: useStallReadsEnabled() });
  const canManage = useCanManageStall();
  const remove = useDeleteOperatingDay(storeId);
  const { notify } = useNotify();
  const [draft, setDraft] = useState(EMPTY);
  const [removing, setRemoving] = useState(null);
  const confirmRemove = () => remove.mutate(removing.date, {
    onSuccess: () => { notify({ tone: 'success', title: 'Day removed' }); setRemoving(null); },
    onError: (error) => {
      // A second delete is a 404: the day is gone either way.
      if (isApiRequestError(error) && error.kind === 'not-found') { notify({ tone: 'info', title: 'Day already removed' }); setRemoving(null); } else notify({ tone: 'warning', title: 'Day not removed', body: describeStallFailure(error, 'profile') });
    },
  });
  return (
    <StallOnlyGate error={days.error} pending={days.isPending} onRetry={() => days.refetch()}>
      <div className="stack">
        <PageActions><LinkButton to="/settings/stall" icon="arrow-left">Stall profile</LinkButton></PageActions>
        <p className="text-muted">Days you open in the next 30 days. A day without an entry uses the default hours of your stall profile. Once a day's fee is settled it can no longer be changed.</p>
        <DataTable
          caption="Operating days"
          columns={[
            { id: 'date', header: 'Date', rowHeader: true, cell: (d) => <DateText value={`${d.date}T00:00:00`} dateStyle="medium" /> },
            { id: 'hours', header: 'Hours', cell: (d) => `${timeOf(d.opening)}–${timeOf(d.closing)}` },
            { id: 'fee', header: 'Fee', cell: (d) => <Badge tone={DAY_FEE_STATUS[d.feeStatus]?.tone ?? 'neutral'}>{DAY_FEE_STATUS[d.feeStatus]?.label ?? d.feeStatus}</Badge> },
          ]}
          rows={days.data ?? []}
          getRowId={(d) => d.date}
          getRowLabel={(d) => `day ${d.date}`}
          rowActions={canManage ? (d) => (canChangeDay(d) ? [
            { id: 'edit', label: 'Edit hours', icon: 'pencil-outline', onSelect: () => setDraft({ date: d.date, opening: timeOf(d.opening), closing: timeOf(d.closing) }) },
            { id: 'remove', label: 'Remove', icon: 'delete-outline', onSelect: () => setRemoving(d) },
          ] : []) : undefined}
          empty={<EmptyState title="No days scheduled"><p className="text-muted">Add a day below to open on special hours.</p></EmptyState>}
        />
        {canManage ? <Card title="Add or change a day"><DayForm storeId={storeId} draft={draft} setDraft={setDraft} /></Card> : <Alert tone="info" title="View only.">Changing the calendar needs the local market manage permission in this store.</Alert>}
        {removing && (
          <ConfirmDialog open title={`Remove ${removing.date}?`} tone="danger" confirmLabel="Remove" pendingLabel="Removing…" pending={remove.isPending} onConfirm={confirmRemove} onCancel={() => setRemoving(null)}>
            <p>The day goes back to the default hours of your stall profile.</p>
          </ConfirmDialog>
        )}
      </div>
    </StallOnlyGate>
  );
}

/** /settings/stall/calendar: the stall's operating days (TASK-031 slice 2, backend E19-T06). */
export function OperatingCalendarPage() {
  return <RequireStore>{(storeId) => <Calendar key={storeId} storeId={storeId} />}</RequireStore>;
}
