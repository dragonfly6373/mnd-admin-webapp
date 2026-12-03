import { useEffect, useMemo, useState } from 'react';
import { isApiRequestError, isUnknownOutcome } from '@common/api/api-error.js';
import { Alert, Button, Card, Checkbox, FormErrorSummary, Select, TextArea, TextInput, useNotify } from '@common/components/ui';
import { FORM_ERROR_KINDS, mapFieldErrors, toSummary } from '@common/utils/form-errors.js';
import { useCreateSlotPriceOverride, useUpdateSlotPriceOverride } from '../hooks/usePricing.js';
import { PRICE_LIST_STATUS_OPTIONS } from '../utils/pricing-copy.js';
import { KINDS } from '../utils/slot-markdown-form.js';
import { checkOverride, OVERRIDE_MODES, overrideSignature, REASON_MAX, toOverrideForm } from '../utils/slot-override-form.js';
import { WriteError } from './WriteError.jsx';

const fid = (key) => `slot-override-${key}`;

/**
 * A slot price override (`POST`/`PATCH /slot-price-overrides`, backend E05-T09). Same save rules as the markdown rule form:
 * a `PATCH` replaces every field with the `version` (409 when stale), and an unknown outcome locks the form.
 */
export function SlotPriceOverrideForm({ storeId, saved, precisions, currencies, defaultCurrency, onDirtyChange, onSaved }) {
  const creating = !saved;
  const [form, setForm] = useState(() => ({ ...toOverrideForm(saved), ...(creating && { currencyCode: defaultCurrency }) }));
  const [initial, setInitial] = useState(() => overrideSignature(form));
  const [clientErrors, setClientErrors] = useState(null);
  const create = useCreateSlotPriceOverride(storeId);
  const update = useUpdateSlotPriceOverride(storeId, saved?.id);
  const write = creating ? create : update;
  const { notify } = useNotify();
  const unknown = isUnknownOutcome(write.error);
  const locked = write.isPending || unknown;
  const dirty = overrideSignature(form) !== initial;
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  const serverError = isApiRequestError(write.error) ? write.error : null;
  const formError = serverError && FORM_ERROR_KINDS.has(serverError.kind) ? serverError : null;
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: mapFieldErrors(formError) }, [formError]);
  const shown = clientErrors ?? summaryError;
  const errorFor = (key) => shown?.fieldErrors[key]?.[0];
  const set = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));
  const toggleKind = (value) => (event) => setForm((f) => ({ ...f, kinds: event.target.checked ? [...f.kinds, value] : f.kinds.filter((v) => v !== value) }));
  const fixed = form.mode === 'FIXED';

  const fieldIds = { resourceIds: fid('resource-ids'), slotDateFrom: fid('from'), slotDateTo: fid('to'), windowStart: fid('window-start'), windowEnd: fid('window-end'), currencyCode: fid('currency'), amount: fid('amount'), reason: fid('reason'), priority: fid('priority') };
  const labels = { resourceIds: 'Resources', slotDateFrom: 'First slot date', slotDateTo: 'Last slot date', windowStart: 'Window starts', windowEnd: 'Window ends', currencyCode: 'Currency', amount: 'Fixed price', reason: 'Reason', priority: 'Priority' };

  const submit = (event) => {
    event.preventDefault();
    const checked = checkOverride(form, { precisions, version: saved?.version });
    if (checked.errors) { setClientErrors(toSummary(checked.errors)); return; }
    setClientErrors(null);
    write.mutate(checked.body, {
      onSuccess: (override) => {
        notify({ tone: 'success', title: creating ? 'Override created' : 'Override saved' });
        setInitial(overrideSignature(toOverrideForm(override)));
        onSaved(override, creating);
      },
    });
  };

  return (
    <form className="stack" onSubmit={submit} noValidate aria-label="Price override">
      {write.error && !formError && !unknown && <WriteError error={write.error} />}
      {formError?.kind === 'conflict' && <Alert tone="warning" title="The override changed.">Someone else saved this override. Reload the page to see their version, then make your change again.</Alert>}
      {unknown && <Alert tone="warning" live="assertive" title="No answer from the server.">{creating ? 'The override may have been created. Check the override list before creating it again.' : 'The override may or may not have been saved. Reload the page to see which, then change it again if needed.'}</Alert>}
      <FormErrorSummary error={shown} fieldIds={fieldIds} labels={labels} />
      <fieldset className="fieldset--plain stack" disabled={locked}>
        <Card title="Which slots">
          <div className="stack">
            <p className="text-small"><strong>Kinds</strong></p>
            <p className="text-muted text-small">Leave all unticked to match every kind.</p>
            {KINDS.map((k) => <Checkbox key={k.value} id={fid(`kind-${k.value}`)} label={k.label} checked={form.kinds.includes(k.value)} onChange={toggleKind(k.value)} />)}
            <TextArea id={fieldIds.resourceIds} label="Resources" rows={3} value={form.resourceIds} onChange={set('resourceIds')} error={errorFor('resourceIds')} help="Booking resource IDs, one per line. Empty means every resource." />
            <div className="form-grid">
              <TextInput id={fieldIds.slotDateFrom} label="First slot date" type="date" required value={form.slotDateFrom} onChange={set('slotDateFrom')} error={errorFor('slotDateFrom')} help="The slot's local date." />
              <TextInput id={fieldIds.slotDateTo} label="Last slot date" type="date" required value={form.slotDateTo} onChange={set('slotDateTo')} error={errorFor('slotDateTo')} />
              <TextInput id={fieldIds.windowStart} label="Window starts" type="time" value={form.windowStart} onChange={set('windowStart')} error={errorFor('windowStart')} help="Slot start time. Leave both times empty for the whole day." />
              <TextInput id={fieldIds.windowEnd} label="Window ends" type="time" value={form.windowEnd} onChange={set('windowEnd')} error={errorFor('windowEnd')} />
            </div>
          </div>
        </Card>
        <Card title="The price">
          <div className="form-grid">
            <Select id={fid('mode')} label="What happens" value={form.mode} onChange={set('mode')} options={OVERRIDE_MODES} />
            {fixed && <TextInput id={fieldIds.currencyCode} label="Currency" maxLength={3} list={fid('currencies')} value={form.currencyCode} onChange={set('currencyCode')} error={errorFor('currencyCode')} />}
            {fixed && <TextInput id={fieldIds.amount} label="Fixed price" inputMode="decimal" value={form.amount} onChange={set('amount')} error={errorFor('amount')} help="The slot costs exactly this." />}
          </div>
          <datalist id={fid('currencies')}>{currencies.map((c) => <option key={c.code} value={c.code} />)}</datalist>
          <TextArea id={fieldIds.reason} label="Reason" rows={2} maxLength={REASON_MAX} value={form.reason} onChange={set('reason')} error={errorFor('reason')} help="Optional, for your team." />
          <div className="form-grid">
            <Select id={fid('status')} label="Status" value={form.status} onChange={set('status')} options={PRICE_LIST_STATUS_OPTIONS} help="A draft is saved but never applied." />
            <TextInput id={fieldIds.priority} label="Priority" inputMode="numeric" value={form.priority} onChange={set('priority')} error={errorFor('priority')} help="When overrides overlap, the highest priority wins." />
          </div>
        </Card>
      </fieldset>
      <div className="form-actions">
        <Button type="submit" variant="primary" pending={write.isPending} pendingLabel="Saving…" disabled={locked || (!creating && !dirty)}>{creating ? 'Create override' : 'Save changes'}</Button>
      </div>
    </form>
  );
}
