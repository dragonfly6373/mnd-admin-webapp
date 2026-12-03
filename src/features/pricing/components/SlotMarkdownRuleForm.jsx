import { useEffect, useMemo, useState } from 'react';
import { isApiRequestError, isUnknownOutcome } from '@common/api/api-error.js';
import { Alert, Button, Card, Checkbox, FormErrorSummary, IconButton, Select, TextArea, TextInput, useNotify } from '@common/components/ui';
import { FORM_ERROR_KINDS, mapFieldErrors, toSummary } from '@common/utils/form-errors.js';
import { useCreateSlotMarkdownRule, useUpdateSlotMarkdownRule } from '../hooks/usePricing.js';
import { checkRule, KINDS, newTier, ruleSignature, TIER_MAX, toRuleForm, WEEKDAYS } from '../utils/slot-markdown-form.js';
import { PRICE_LIST_STATUS_OPTIONS } from '../utils/pricing-copy.js';
import { WriteError } from './WriteError.jsx';

const fid = (key) => `slot-rule-${key.replaceAll('.', '-')}`;

/**
 * A slot markdown rule and its time tiers (`POST`/`PATCH /slot-markdown-rules`, backend E05-T09). A `PATCH` replaces every
 * field and carries the rule's `version` (409 when stale: the rule reloads). A `PATCH` is replay-safe only while the
 * version still matches, and a replay after it applied is a 409, so an unknown outcome locks the form and says to
 * reload; a `POST` is not replay-safe either, so it says to check the list.
 */
export function SlotMarkdownRuleForm({ storeId, saved, precisions, currencies, defaultCurrency, onDirtyChange, onSaved }) {
  const creating = !saved;
  const [form, setForm] = useState(() => ({ ...toRuleForm(saved), ...(creating && { currencyCode: '' }) }));
  const [initial, setInitial] = useState(() => ruleSignature(toRuleForm(saved)));
  const [clientErrors, setClientErrors] = useState(null);
  const create = useCreateSlotMarkdownRule(storeId);
  const update = useUpdateSlotMarkdownRule(storeId, saved?.id);
  const write = creating ? create : update;
  const { notify } = useNotify();
  const unknown = isUnknownOutcome(write.error);
  const locked = write.isPending || unknown;
  const dirty = ruleSignature(form) !== initial;
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  const serverError = isApiRequestError(write.error) ? write.error : null;
  const formError = serverError && FORM_ERROR_KINDS.has(serverError.kind) ? serverError : null;
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: mapFieldErrors(formError) }, [formError]);
  const shown = clientErrors ?? summaryError;
  const errorFor = (key) => shown?.fieldErrors[key]?.[0];

  const set = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));
  const toggle = (key, value) => (event) => setForm((f) => ({ ...f, [key]: event.target.checked ? [...f[key], value] : f[key].filter((v) => v !== value) }));
  const setTier = (index, key) => (event) => setForm((f) => ({ ...f, tiers: f.tiers.map((t, i) => (i === index ? { ...t, [key]: event.target.value } : t)) }));

  const fieldIds = { name: fid('name'), kinds: fid('kind-FACILITY'), weekdays: fid('day-1'), resourceIds: fid('resource-ids'), windowStart: fid('window-start'), windowEnd: fid('window-end'), validTo: fid('valid-to'), priority: fid('priority'), currencyCode: fid('currency'), floorAmount: fid('floor'), tiers: fid('add-tier') };
  const labels = { name: 'Name', kinds: 'Kinds', weekdays: 'Days', resourceIds: 'Resources', windowStart: 'Window starts', windowEnd: 'Window ends', validTo: 'Last day', priority: 'Priority', currencyCode: 'Currency', floorAmount: 'Floor price', tiers: 'Tiers' };
  form.tiers.forEach((t, i) => {
    for (const f of ['minMinutes', 'maxMinutes', 'discount', 'occupancy', 'multiplier']) { fieldIds[`tiers.${i}.${f}`] = fid(`tiers.${i}.${f}`); labels[`tiers.${i}.${f}`] = `Tier ${i + 1}`; }
  });

  const submit = (event) => {
    event.preventDefault();
    const checked = checkRule(form, { precisions, version: saved?.version });
    if (checked.errors) { setClientErrors(toSummary(checked.errors)); return; }
    setClientErrors(null);
    write.mutate(checked.body, {
      onSuccess: (rule) => {
        notify({ tone: 'success', title: creating ? 'Rule created' : 'Rule saved' });
        setInitial(ruleSignature(toRuleForm(rule)));
        onSaved(rule, creating);
      },
    });
  };

  return (
    <form className="stack" onSubmit={submit} noValidate aria-label="Markdown rule">
      {write.error && !formError && !unknown && <WriteError error={write.error} />}
      {formError?.kind === 'conflict' && <Alert tone="warning" title="The rule changed.">Someone else saved this rule. Reload the page to see their version, then make your change again.</Alert>}
      {unknown && <Alert tone="warning" live="assertive" title="No answer from the server.">{creating ? 'The rule may have been created. Check the rule list before creating it again.' : 'The rule may or may not have been saved. Reload the page to see which, then change it again if needed.'}</Alert>}
      <FormErrorSummary error={shown} fieldIds={fieldIds} labels={labels} />
      <fieldset className="fieldset--plain stack" disabled={locked}>
        <Card title="Rule">
          <div className="form-grid">
            <TextInput id={fieldIds.name} label="Name" required maxLength={200} value={form.name} onChange={set('name')} error={errorFor('name')} />
            <Select id={fid('status')} label="Status" value={form.status} onChange={set('status')} options={PRICE_LIST_STATUS_OPTIONS} help="A draft is saved but never applied." />
            <TextInput id={fieldIds.priority} label="Priority" inputMode="numeric" value={form.priority} onChange={set('priority')} error={errorFor('priority')} help="When rules overlap, the highest priority wins." />
          </div>
          <div className="stack">
            <p className="text-small"><strong>Kinds</strong></p>
            {KINDS.map((k) => <Checkbox key={k.value} id={fid(`kind-${k.value}`)} label={k.label} checked={form.kinds.includes(k.value)} onChange={toggle('kinds', k.value)} error={k.value === 'FACILITY' ? errorFor('kinds') : undefined} />)}
          </div>
          <TextArea id={fieldIds.resourceIds} label="Resources" rows={3} value={form.resourceIds} onChange={set('resourceIds')} error={errorFor('resourceIds')} help="Booking resource IDs, one per line. Empty means every resource of the kinds. An unknown ID never matches." />
        </Card>
        <Card title="When it applies">
          <div className="stack">
            <p className="text-small"><strong>Days of the slot</strong></p>
            <div className="inline">
              {WEEKDAYS.map(([n, label]) => <Checkbox key={n} id={fid(`day-${n}`)} label={label} checked={form.weekdays.includes(n)} onChange={toggle('weekdays', n)} error={n === 1 ? errorFor('weekdays') : undefined} />)}
            </div>
            <div className="form-grid">
              <TextInput id={fieldIds.windowStart} label="Window starts" type="time" required value={form.windowStart} onChange={set('windowStart')} error={errorFor('windowStart')} help="Slot start time, in the slot's local time." />
              <TextInput id={fieldIds.windowEnd} label="Window ends" type="time" required value={form.windowEnd} onChange={set('windowEnd')} error={errorFor('windowEnd')} />
              <TextInput id={fid('valid-from')} label="First day" type="date" value={form.validFrom} onChange={set('validFrom')} help="Slot date. Empty means no start." />
              <TextInput id={fieldIds.validTo} label="Last day" type="date" value={form.validTo} onChange={set('validTo')} error={errorFor('validTo')} help="Empty means no end." />
            </div>
          </div>
        </Card>
        <Card title="Price limits">
          <div className="form-grid">
            <TextInput id={fieldIds.currencyCode} label="Currency" maxLength={3} list={fid('currencies')} value={form.currencyCode} onChange={set('currencyCode')} error={errorFor('currencyCode')} help={defaultCurrency ? `Only needed with a floor, for example ${defaultCurrency}.` : 'Only needed with a floor.'} />
            <TextInput id={fieldIds.floorAmount} label="Floor price" inputMode="decimal" value={form.floorAmount} onChange={set('floorAmount')} error={errorFor('floorAmount')} help="The price never goes below this. Empty means no floor." />
          </div>
          <datalist id={fid('currencies')}>{currencies.map((c) => <option key={c.code} value={c.code} />)}</datalist>
          <Checkbox id={fid('excludes')} label="Promotions do not apply to a marked-down slot" checked={form.excludesPromotions} onChange={(e) => setForm((f) => ({ ...f, excludesPromotions: e.target.checked }))} />
        </Card>
        <Card title="Time tiers">
          <div className="stack">
            <p className="text-muted text-small">Each tier lowers the price while the slot starts within its range. A price can only go down, never above the base price. Ranges of one rule must not overlap.</p>
            {errorFor('tiers') && <p className="field-error" role="alert">{errorFor('tiers')}</p>}
            {form.tiers.map((t, i) => (
              <div key={t.key} className="form-grid" role="group" aria-label={`Tier ${i + 1}`}>
                <TextInput id={fid(`tiers.${i}.minMinutes`)} label={`Tier ${i + 1}: from (minutes before start)`} inputMode="numeric" value={t.minMinutes} onChange={setTier(i, 'minMinutes')} error={errorFor(`tiers.${i}.minMinutes`)} />
                <TextInput id={fid(`tiers.${i}.maxMinutes`)} label={`Tier ${i + 1}: up to (minutes)`} inputMode="numeric" value={t.maxMinutes} onChange={setTier(i, 'maxMinutes')} error={errorFor(`tiers.${i}.maxMinutes`)} help="Empty means no end." />
                <TextInput id={fid(`tiers.${i}.discount`)} label={`Tier ${i + 1}: discount (%)`} inputMode="decimal" value={t.discount} onChange={setTier(i, 'discount')} error={errorFor(`tiers.${i}.discount`)} />
                <TextInput id={fid(`tiers.${i}.occupancy`)} label={`Tier ${i + 1}: only when booked at most (%)`} inputMode="decimal" value={t.occupancy} onChange={setTier(i, 'occupancy')} error={errorFor(`tiers.${i}.occupancy`)} help="Empty means any." />
                <TextInput id={fid(`tiers.${i}.multiplier`)} label={`Tier ${i + 1}: occupancy factor (%)`} inputMode="decimal" value={t.multiplier} onChange={setTier(i, 'multiplier')} error={errorFor(`tiers.${i}.multiplier`)} help="50 to 100. Empty means 100." />
                <IconButton icon="delete-outline" label={`Remove tier ${i + 1}`} onClick={() => setForm((f) => ({ ...f, tiers: f.tiers.filter((_, j) => j !== i) }))} />
              </div>
            ))}
            <div><Button id={fieldIds.tiers} disabled={form.tiers.length >= TIER_MAX} onClick={() => setForm((f) => ({ ...f, tiers: [...f.tiers, newTier()] }))}>Add tier</Button></div>
          </div>
        </Card>
      </fieldset>
      <div className="form-actions">
        <Button type="submit" variant="primary" pending={write.isPending} pendingLabel="Saving…" disabled={locked || (!creating && !dirty)}>{creating ? 'Create rule' : 'Save changes'}</Button>
      </div>
    </form>
  );
}

