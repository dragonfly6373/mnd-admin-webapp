import { useState } from 'react';
import { isApiRequestError } from '@common/api/api-error.js';
import { Alert, Button, Card, ConfirmDialog, ErrorState, FormErrorSummary, LoadingState, Select, TextInput, useNotify } from '@common/components/ui';
import { useReplaceSchedule, useSchedule } from '../hooks/useBooking.js';
import { describeBookingFailure, isUnknownOutcome, WEEKDAYS } from '../utils/booking-copy.js';
import { newRule, pathKey, RULE_MAX, toRuleRows, toScheduleBody, validateRules } from '../utils/schedule-form.js';

const WEEKDAY_OPTIONS = WEEKDAYS.map((label, i) => ({ value: String(i + 1), label }));

/**
 * The weekly opening hours of one resource (TASK-027, backend E17-T02 and E17-T15). The editor starts from the saved rules
 * (`GET …/schedule`); the backend can only replace the whole set, so replacing still needs a confirmation. A replace-all
 * `PUT` is retry-safe: an unknown outcome offers the same body again.
 */
function ScheduleForm({ storeId, resource, canEdit, saved }) {
  const [rows, setRows] = useState(() => toRuleRows(saved));
  const [errors, setErrors] = useState({});
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState(null);
  const replace = useReplaceSchedule(storeId, resource.id);
  const { notify } = useNotify();
  const serverError = isApiRequestError(replace.error) ? replace.error : null;
  const unknown = isUnknownOutcome(replace.error);
  const busy = replace.isPending;
  const locked = !canEdit || busy || unknown;
  const serverFieldErrors = Object.fromEntries(Object.entries(serverError?.fieldErrors ?? {}).map(([k, v]) => [pathKey(k), v]));
  const errorFor = (key) => errors[key] ?? serverFieldErrors[key]?.[0];

  const update = (key, field) => (event) => setRows((list) => list.map((r) => (r.key === key ? { ...r, [field]: event.target.value } : r)));
  const remove = (key) => setRows((list) => list.filter((r) => r.key !== key));

  const review = () => {
    const found = validateRules(rows);
    setErrors(found);
    if (Object.keys(found).length === 0) setConfirming(true);
  };
  const send = () => {
    replace.mutate(toScheduleBody(rows), {
      onSuccess: (saved) => {
        setConfirming(false);
        setRows(toRuleRows(saved.rules));
        setResult(saved);
        notify({ tone: 'success', title: 'Schedule saved', body: `${saved.slotsCreated} slots created, ${saved.slotsClosed} closed, ${saved.slotsRemoved} removed.` });
      },
      onError: () => setConfirming(false),
    });
  };

  const summary = Object.keys(errors).length
    ? { formErrors: [], fieldErrors: Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, [v]])) }
    : serverError?.kind === 'validation' ? { formErrors: serverError.formErrors, fieldErrors: serverFieldErrors } : null;

  return (
    <Card title="Weekly schedule">
      <div className="stack">
        <p className="text-muted">
          Opening windows in {resource.timeZone}, one or more per weekday. Slots are generated from them for the next weeks. Saving replaces the whole schedule: windows you remove here are removed from the resource.
        </p>
        {serverError && serverError.kind !== 'validation' && (
          <Alert tone={unknown ? 'warning' : 'danger'} live="assertive" title={unknown ? 'No answer from the server.' : undefined}>
            {unknown ? 'The schedule may or may not have been saved. Send the same schedule again: it is applied once.' : describeBookingFailure(serverError)}
          </Alert>
        )}
        <FormErrorSummary error={summary} fieldIds={{}} labels={{}} />
        {result && (
          <Alert tone="success" title="Last saved in this visit.">
            {`${result.rules.length} windows. Slots: ${result.slotsCreated} created, ${result.slotsClosed} closed, ${result.slotsRemoved} removed.`}
          </Alert>
        )}
        <fieldset className="fieldset--plain stack" disabled={locked}>
          {rows.length === 0 && <p className="text-muted">No windows entered. Saving an empty schedule closes the resource for new slots.</p>}
          {rows.map((row, i) => (
            <div key={row.key} className="form-grid" role="group" aria-label={`Window ${i + 1}`}>
              <Select id={`rule-${row.key}-weekday`} label="Weekday" value={row.weekday} onChange={update(row.key, 'weekday')} options={WEEKDAY_OPTIONS} />
              <TextInput id={`rule-${row.key}-opens`} type="time" label="Opens" required value={row.opensAt} onChange={update(row.key, 'opensAt')} error={errorFor(`rules.${i}.opensAt`)} />
              <TextInput id={`rule-${row.key}-closes`} type="time" label="Closes" required value={row.closesAt} onChange={update(row.key, 'closesAt')} error={errorFor(`rules.${i}.closesAt`)} help="Slots must end by closing time." />
              <TextInput id={`rule-${row.key}-from`} type="date" label="From (optional)" value={row.validFrom} onChange={update(row.key, 'validFrom')} error={errorFor(`rules.${i}.validFrom`)} help="Empty: today." />
              <TextInput id={`rule-${row.key}-to`} type="date" label="Until (optional)" value={row.validTo} onChange={update(row.key, 'validTo')} error={errorFor(`rules.${i}.validTo`)} help="Empty: open-ended." />
              <div><Button icon="delete-outline" onClick={() => remove(row.key)} aria-label={`Remove window ${i + 1}`}>Remove</Button></div>
            </div>
          ))}
        </fieldset>
        {canEdit ? (
          <div className="form-actions">
            <Button icon="plus" disabled={locked || rows.length >= RULE_MAX} onClick={() => setRows((list) => [...list, newRule(list.length ? Number(list[list.length - 1].weekday) : 1)])}>Add window</Button>
            <Button variant="primary" icon="content-save-outline" disabled={busy} pending={busy} pendingLabel="Saving…" onClick={unknown ? send : review}>
              {unknown ? 'Send again' : 'Replace schedule'}
            </Button>
          </div>
        ) : (
          <p className="text-small text-muted">Changing the schedule needs the booking manage permission.</p>
        )}
      </div>
      <ConfirmDialog open={confirming} title="Replace the whole weekly schedule?" tone="primary" confirmLabel="Replace schedule" pendingLabel="Saving…" pending={busy} onConfirm={send} onCancel={() => setConfirming(false)}>
        <p>{`The ${rows.length} window${rows.length === 1 ? '' : 's'} on screen become the only opening hours of ${resource.name}. Saved windows that are not listed here are removed. Slots without bookings that no longer fit are deleted; slots with holds or bookings are closed, not deleted.`}</p>
      </ConfirmDialog>
    </Card>
  );
}

export function ScheduleCard({ storeId, resource, canEdit }) {
  const schedule = useSchedule(storeId, resource.id);
  if (schedule.isPending) return <Card title="Weekly schedule"><LoadingState label="Loading the schedule…" /></Card>;
  if (schedule.error) return <Card title="Weekly schedule"><ErrorState error={schedule.error} onRetry={() => schedule.refetch()} /></Card>;
  return <ScheduleForm storeId={storeId} resource={resource} canEdit={canEdit} saved={schedule.data.rules} />;
}
