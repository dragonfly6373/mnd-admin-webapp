import { useEffect, useMemo, useState } from 'react';
import { isApiRequestError } from '@common/api/api-error.js';
import { Alert, Button, Card, Checkbox, FormActions, FormErrorSummary, Select, TextInput, UnsavedChangesPrompt, useUnsavedChanges } from '@common/components/ui';
import { describeBookingFailure, isUnknownOutcome, KIND_OPTIONS } from '../utils/booking-copy.js';
import { diffResource, emptyResource, toCreateBody, toResourceDraft, validateResource } from '../utils/resource-form.js';

const FORM_KINDS = new Set(['validation', 'unprocessable']);
const FIELDS = {
  name: ['resource-name', 'Name'],
  kind: ['resource-kind', 'Kind'],
  timeZone: ['resource-time-zone', 'Time zone'],
  slotMinutes: ['resource-slot-minutes', 'Slot length'],
  bufferMinutes: ['resource-buffer-minutes', 'Buffer'],
  capacity: ['resource-capacity', 'Capacity'],
  minParticipants: ['resource-min-participants', 'Minimum participants'],
  variantId: ['resource-variant-id', 'Bookable variant'],
  stockLocationId: ['resource-location-id', 'Venue'],
};
const fieldIds = Object.fromEntries(Object.entries(FIELDS).map(([k, [id]]) => [k, id]));
const labels = Object.fromEntries(Object.entries(FIELDS).map(([k, [, label]]) => [k, label]));
const asSummary = (errors) => ({ formErrors: [], fieldErrors: Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, [v]])) });

/**
 * Create or edit one booking resource (TASK-027, backend E17-T02). `resource` is null when creating. Kind and time zone
 * are fixed at creation; the variant and venue links can be set but not cleared once given. A create is not replay-safe
 * (no Idempotency-Key), so after an unknown outcome the form locks and asks the person to check the list first.
 */
export function ResourceForm({ resource, canEdit, mutation, onSaved }) {
  const creating = !resource;
  const [draft, setDraft] = useState(() => (resource ? toResourceDraft(resource) : emptyResource()));
  const [clientErrors, setClientErrors] = useState(null);
  const [saved, setSaved] = useState(null);
  const body = canEdit ? (creating ? toCreateBody(draft) : diffResource(resource, draft)) : null;
  const dirty = creating ? draft.name.trim() !== '' : body !== null;
  const blocker = useUnsavedChanges(dirty && !mutation.isPending && !saved);
  // After the blocker hook: its effect must see the cleared dirty flag before this one navigates away.
  useEffect(() => {
    if (saved) onSaved(saved);
  }, [saved, onSaved]);
  const serverError = isApiRequestError(mutation.error) ? mutation.error : null;
  const formError = serverError && FORM_KINDS.has(serverError.kind) ? serverError : null;
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: formError.fieldErrors }, [formError]);
  const errorFor = (key) => clientErrors?.fieldErrors[key]?.[0] ?? summaryError?.fieldErrors[key]?.[0];
  const unknown = isUnknownOutcome(mutation.error);
  const locked = !canEdit || mutation.isPending || (creating && unknown);

  const setText = (key) => (event) => setDraft((d) => ({ ...d, [key]: event.target.value }));
  const discard = () => {
    setDraft(resource ? toResourceDraft(resource) : emptyResource());
    setClientErrors(null);
    mutation.reset();
  };

  const submit = (event) => {
    event.preventDefault();
    if (!body) return;
    const errors = validateResource(draft, { creating });
    if (Object.keys(errors).length) {
      setClientErrors(asSummary(errors));
      return;
    }
    setClientErrors(null);
    mutation.mutate(body, { onSuccess: (result) => setSaved(result) });
  };

  return (
    <form className="stack" onSubmit={submit} noValidate aria-label={creating ? 'New booking resource' : 'Booking resource'}>
      {!canEdit && (
        <Alert tone="info" title="View only.">
          Changing booking resources needs the booking manage permission in this store.
        </Alert>
      )}
      {serverError && !formError && (
        <Alert tone={unknown ? 'warning' : 'danger'} live="assertive" title={unknown ? 'No answer from the server.' : undefined}>
          {unknown
            ? creating
              ? 'The resource may or may not have been created. Check the resource list before creating it again.'
              : 'The change may or may not have been saved. Send it again: the same fields are applied once.'
            : describeBookingFailure(serverError)}
        </Alert>
      )}
      <FormErrorSummary error={clientErrors ?? summaryError} fieldIds={fieldIds} labels={labels} />

      <fieldset className="fieldset--plain stack" disabled={locked}>
        <Card title="Resource">
          <div className="form-grid">
            <TextInput id={fieldIds.name} label="Name" required maxLength={200} value={draft.name} onChange={setText('name')} error={errorFor('name')} />
            <Select id={fieldIds.kind} label="Kind" required value={draft.kind} onChange={setText('kind')} options={KIND_OPTIONS} disabled={!creating || locked} error={errorFor('kind')} help={creating ? 'Fixed once the resource is created.' : 'Fixed at creation.'} />
            <TextInput id={fieldIds.timeZone} label="Time zone" required maxLength={64} value={draft.timeZone} onChange={setText('timeZone')} disabled={!creating || locked} error={errorFor('timeZone')} help="An IANA zone, such as Asia/Ho_Chi_Minh. Opening hours and slots follow it. Fixed at creation." />
          </div>
        </Card>
        <Card title="Slots and capacity">
          <div className="form-grid">
            <TextInput id={fieldIds.slotMinutes} type="number" inputMode="numeric" min="5" max="1440" label="Slot length (minutes)" required value={draft.slotMinutes} onChange={setText('slotMinutes')} error={errorFor('slotMinutes')} help="5 to 1440. Slots in use keep their length." />
            <TextInput id={fieldIds.bufferMinutes} type="number" inputMode="numeric" min="0" max="720" label="Buffer between slots (minutes)" value={draft.bufferMinutes} onChange={setText('bufferMinutes')} error={errorFor('bufferMinutes')} help={creating ? 'Leave empty for the server default.' : '0 to 720.'} />
            <TextInput id={fieldIds.capacity} type="number" inputMode="numeric" min="1" max="10000" label="Capacity per slot" value={draft.capacity} onChange={setText('capacity')} error={errorFor('capacity')} help={creating ? 'Leave empty for the server default.' : '1 to 10000. Slots in use keep their capacity.'} />
            <TextInput id={fieldIds.minParticipants} type="number" inputMode="numeric" min="1" max="10000" label="Minimum participants" value={draft.minParticipants} onChange={setText('minParticipants')} error={errorFor('minParticipants')} help="Leave empty for no minimum. Emptying it later removes the minimum." />
          </div>
        </Card>
        <Card title="Links">
          <div className="form-grid">
            <TextInput id={fieldIds.variantId} label="Bookable variant ID" maxLength={255} value={draft.variantId} onChange={setText('variantId')} disabled={!creating && Boolean(resource.variantId)} error={errorFor('variantId')} help="The product variant buyers book. It must need no shipping and not be linked elsewhere. Once linked it cannot be cleared." />
            <TextInput id={fieldIds.stockLocationId} label="Venue (stock location) ID" maxLength={255} value={draft.stockLocationId} onChange={setText('stockLocationId')} disabled={!creating && Boolean(resource.stockLocationId)} error={errorFor('stockLocationId')} help="Optional. Once linked it cannot be cleared." />
          </div>
          <Checkbox id="resource-active" label="Active" checked={draft.active} onChange={(e) => setDraft((d) => ({ ...d, active: e.target.checked }))} help="Switching a resource off removes its unused future slots and closes the ones with bookings." />
        </Card>
      </fieldset>

      {canEdit && (
        <FormActions>
          <Button type="submit" variant="primary" icon="content-save-outline" disabled={!dirty || (creating && unknown)} pending={mutation.isPending} pendingLabel="Saving…">
            {creating ? 'Create resource' : 'Save changes'}
          </Button>
          <Button disabled={!dirty || mutation.isPending} onClick={discard}>Discard changes</Button>
        </FormActions>
      )}
      <UnsavedChangesPrompt blocker={blocker} />
    </form>
  );
}
