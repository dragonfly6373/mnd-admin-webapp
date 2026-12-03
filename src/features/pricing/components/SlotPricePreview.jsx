import { useState } from 'react';
import { Alert, Button, Card, FormErrorSummary, KeyValueList, Select, TextInput } from '@common/components/ui';
import { formatMoney } from '@common/utils/format.js';
import { isApiRequestError } from '@common/api/api-error.js';
import { usePreviewSlotPrice } from '../hooks/usePricing.js';
import { checkPreview, KINDS } from '../utils/slot-markdown-form.js';
import { toSummary } from '@common/utils/form-errors.js';

const SOURCE = { BASE: 'The base price (no rule matched)', OVERRIDE: 'A slot price override', MARKDOWN: 'A markdown rule' };
const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Ho_Chi_Minh'; } catch { return 'Asia/Ho_Chi_Minh'; } };

/** Computes the price of one slot from the saved rules and overrides without saving anything (`POST …/preview`). */
export function SlotPricePreview({ storeId, defaultCurrency, precisions }) {
  const [f, setF] = useState({ resourceKind: 'FACILITY', resourceId: '', slotStartsAt: '', timeZone: zone(), occupancy: '0', baseAmount: '', currencyCode: defaultCurrency });
  const [errors, setErrors] = useState(null);
  const preview = usePreviewSlotPrice(storeId);
  const set = (key) => (event) => setF((v) => ({ ...v, [key]: event.target.value }));
  const run = (event) => {
    event.preventDefault();
    const code = f.currencyCode.trim().toUpperCase();
    const checked = checkPreview(f, { precision: precisions.get(code) ?? 0 });
    if (checked.errors) { setErrors(toSummary(checked.errors)); return; }
    setErrors(null);
    preview.mutate(checked.body);
  };
  const r = preview.data;
  const err = (k) => errors?.fieldErrors[k]?.[0];
  const serverError = isApiRequestError(preview.error) ? preview.error : null;
  return (
    <Card title="Try a price">
      <form className="stack" onSubmit={run} noValidate aria-label="Price preview">
        <p className="text-muted text-small">Shows what a slot would cost with the saved rules and overrides. Nothing is saved or booked.</p>
        <FormErrorSummary error={errors} fieldIds={{ resourceId: 'preview-resource', slotStartsAt: 'preview-start', timeZone: 'preview-zone', occupancy: 'preview-occupancy', baseAmount: 'preview-base', currencyCode: 'preview-currency' }} labels={{ resourceId: 'Resource ID', slotStartsAt: 'Slot starts', timeZone: 'Time zone', occupancy: 'Booked', baseAmount: 'Base price', currencyCode: 'Currency' }} />
        <div className="form-grid">
          <Select id="preview-kind" label="Kind" value={f.resourceKind} onChange={set('resourceKind')} options={KINDS} />
          <TextInput id="preview-resource" label="Resource ID" value={f.resourceId} onChange={set('resourceId')} error={err('resourceId')} />
          <TextInput id="preview-start" label="Slot starts" type="datetime-local" value={f.slotStartsAt} onChange={set('slotStartsAt')} error={err('slotStartsAt')} />
          <TextInput id="preview-zone" label="Time zone" value={f.timeZone} onChange={set('timeZone')} error={err('timeZone')} help="The slot's own time zone." />
          <TextInput id="preview-occupancy" label="Booked (%)" inputMode="decimal" value={f.occupancy} onChange={set('occupancy')} error={err('occupancy')} />
          <TextInput id="preview-base" label="Base price" inputMode="decimal" value={f.baseAmount} onChange={set('baseAmount')} error={err('baseAmount')} />
          <TextInput id="preview-currency" label="Currency" maxLength={3} value={f.currencyCode} onChange={set('currencyCode')} error={err('currencyCode')} />
        </div>
        {serverError && <Alert tone="danger">{serverError.formErrors[0] ?? Object.values(serverError.fieldErrors)[0]?.[0] ?? 'The preview was refused.'}</Alert>}
        <div className="form-actions"><Button type="submit" pending={preview.isPending} pendingLabel="Working it out…">Show price</Button></div>
      </form>
      {r && (
        <KeyValueList items={[
          { term: 'Price', value: formatMoney(r.amount, r.currencyCode) },
          { term: 'Comes from', value: SOURCE[r.source] ?? r.source },
          ...(r.discountBp != null ? [{ term: 'Discount', value: `${r.discountBp / 100}%` }] : []),
          { term: 'Promotions', value: r.excludesPromotions ? 'Do not apply' : 'Still apply' },
          { term: 'Next change', value: r.nextChangeAt ? new Date(r.nextChangeAt).toLocaleString() : 'None ahead' },
        ]} />
      )}
    </Card>
  );
}
