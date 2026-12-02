import { useEffect, useMemo, useState } from 'react';
import { isApiRequestError, isUnknownOutcome } from '@common/api/api-error.js';
import { Alert, Button, Card, Checkbox, ErrorState, FormErrorSummary, Select, TextInput, useNotify } from '@common/components/ui';
import { FORM_ERROR_KINDS, mapFieldErrors, toSummary } from '@common/utils/form-errors.js';
import { useCreatePromotion, useUpdatePromotion } from '../hooks/usePricing.js';
import { ALLOCATIONS, checkPromotion, CODE_MAX, formSignature, METHOD_TYPES, PROMOTION_STATUS_OPTIONS, readOnlyReason, TARGET_TYPES, toForm } from '../utils/promotion-form.js';
import { pathKey } from '../utils/pricing-form.js';
import { reachOf } from '../utils/pricing-copy.js';
import { RuleListEditor, ruleFieldIds } from './RuleListEditor.jsx';
import { WriteError } from './WriteError.jsx';

const id = (name) => `promotion-${name}`;

/**
 * A standard promotion with its eligibility rules and one fixed or percentage method (`POST`/`PUT /promotions`).
 * Saving replaces the promotion, its rules and its method. A promotion staff cannot write (buy-and-get, quantity
 * limits, buy rules) is shown read only with the reason. A `PUT` is replay-safe (lock, "Send again"); a `POST` is not
 * (the code is unique, so a replay is `409 codeInUse`, but the first attempt may have succeeded): after an unknown
 * outcome the form locks and asks the person to check the list.
 */
export function PromotionForm({ storeId, saved, campaigns, currencies, precisions, onSaved, onDirtyChange }) {
  const creating = !saved;
  const [form, setForm] = useState(() => toForm(saved, precisions));
  const [initial, setInitial] = useState(() => formSignature(toForm(saved, precisions)));
  const [clientErrors, setClientErrors] = useState(null);
  const [sentBody, setSentBody] = useState(null);
  const create = useCreatePromotion(storeId);
  const update = useUpdatePromotion(storeId, saved?.id);
  const write = creating ? create : update;
  const { notify } = useNotify();
  const readOnly = readOnlyReason(saved);

  const unknown = isUnknownOutcome(write.error);
  const locked = write.isPending || unknown || Boolean(readOnly);
  const dirty = formSignature(form) !== initial;
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  const serverError = isApiRequestError(write.error) ? write.error : null;
  const formError = serverError && FORM_ERROR_KINDS.has(serverError.kind) ? serverError : null;
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: mapFieldErrors(formError, pathKey) }, [formError]);
  const shown = clientErrors ?? summaryError;
  const errorFor = (key) => shown?.fieldErrors[key];

  const edit = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    if (write.error && !unknown) write.reset();
  };
  const editMethod = (patch) => edit({ method: { ...form.method, ...patch } });

  const rulesIds = ruleFieldIds('rules', 'promotion-rule', form.rules, 'Rule');
  const targetIds = ruleFieldIds('applicationMethod.targetRules', 'promotion-target', form.method.targetRules, 'Target rule');
  const fieldIds = { code: id('code'), usageLimit: id('usageLimit'), 'applicationMethod.value': id('value'), 'applicationMethod.currencyCode': id('currency'), 'applicationMethod.allocation': id('allocation'), ...rulesIds.fieldIds, ...targetIds.fieldIds };
  const labels = { code: 'Code', usageLimit: 'Usage limit', 'applicationMethod.value': 'Value', 'applicationMethod.currencyCode': 'Currency', 'applicationMethod.allocation': 'Applied', ...rulesIds.labels, ...targetIds.labels };

  const send = (body) => {
    setSentBody(body);
    write.mutate(body, {
      onSuccess: (detail) => {
        notify({ tone: 'success', title: creating ? 'Promotion created' : 'Promotion saved', body: detail.code });
        setInitial(formSignature(toForm(detail, precisions)));
        setClientErrors(null);
        onSaved(detail, creating);
      },
    });
  };
  const submit = (event) => {
    event.preventDefault();
    if (readOnly) return undefined;
    if (unknown && !creating) return send(sentBody);
    if (!creating && !dirty) return undefined;
    const { errors, body } = checkPromotion(form, precisions);
    if (!body) return setClientErrors(toSummary(errors));
    setClientErrors(null);
    return send(body);
  };

  const percentage = form.method.type === 'percentage';
  const currencyOptions = [{ value: '', label: 'Choose a currency' }, ...[...new Set([...currencies.map((c) => c.code), ...(form.method.currencyCode ? [form.method.currencyCode.toUpperCase()] : [])])].map((c) => ({ value: c, label: c }))];

  return (
    <Card title={creating ? 'New promotion' : 'Promotion'}>
      <form className="stack" onSubmit={submit} noValidate aria-label="Promotion">
        {readOnly && <Alert tone="info" title="Read only">{readOnly}</Alert>}
        {saved && <p className="text-small text-muted">Used {saved.used} time(s). The counter is kept by checkout and cannot be changed here. A promotion cannot be deleted: set it to inactive to switch it off.</p>}
        {unknown && (
          <Alert tone="danger" live="assertive" title="No answer from the server.">
            {creating ? 'The promotion may or may not have been created. Check the list of promotions before creating it again.' : 'The change may or may not have been saved. Send it again: saving the same promotion twice changes nothing.'}
          </Alert>
        )}
        {serverError && !formError && !unknown && (reachOf(serverError) ? <WriteError error={serverError} /> : <ErrorState error={serverError} />)}
        <FormErrorSummary error={shown} fieldIds={fieldIds} labels={labels} />
        <fieldset className="stack fieldset--plain" disabled={locked}>
          <legend className="visually-hidden">Promotion details</legend>
          <div className="form-grid">
            <TextInput id={id('code')} label="Code" required maxLength={CODE_MAX} value={form.code} onChange={(e) => edit({ code: e.target.value })} error={errorFor('code')} help="Unique among active promotions." spellCheck={false} autoComplete="off" />
            <Select id={id('status')} label="Status" required value={form.status} onChange={(e) => edit({ status: e.target.value })} options={PROMOTION_STATUS_OPTIONS} />
            <Select id={id('campaign')} label="Campaign" value={form.campaignId} onChange={(e) => edit({ campaignId: e.target.value })} options={[{ value: '', label: 'No campaign' }, ...campaigns.map((c) => ({ value: c.id, label: c.name }))]} help="Only standard campaigns can be chosen." />
            <TextInput id={id('usageLimit')} label="Usage limit" inputMode="numeric" value={form.usageLimit} onChange={(e) => edit({ usageLimit: e.target.value })} error={errorFor('usageLimit')} help="Empty for no limit. It cannot be below the uses so far." autoComplete="off" />
          </div>
          <Checkbox id={id('automatic')} label="Applied automatically (no code needed at checkout)" checked={form.automatic} onChange={(e) => edit({ automatic: e.target.checked })} />
          <Checkbox id={id('taxInclusive')} label="The value includes tax" checked={form.taxInclusive} onChange={(e) => edit({ taxInclusive: e.target.checked })} />
          <h3>Who is eligible</h3>
          <p className="text-muted text-small">With no rules the promotion applies to every order.</p>
          <RuleListEditor list="rules" idPrefix="promotion-rule" noun="eligibility rule" rules={form.rules} onChange={(rules) => edit({ rules })} errorFor={errorFor} />
          <h3>Discount</h3>
          <div className="form-grid">
            <Select id={id('type')} label="Kind" required value={form.method.type} onChange={(e) => editMethod({ type: e.target.value })} options={METHOD_TYPES} />
            <Select id={id('target')} label="Applies to" required value={form.method.targetType} onChange={(e) => editMethod({ targetType: e.target.value, ...(e.target.value === 'order' ? { allocation: 'once' } : {}) })} options={TARGET_TYPES} />
            <Select id={id('allocation')} label="Applied" required value={form.method.allocation} onChange={(e) => editMethod({ allocation: e.target.value })} options={form.method.targetType === 'order' ? ALLOCATIONS.filter((a) => a.value === 'once') : ALLOCATIONS} error={errorFor('applicationMethod.allocation')} />
            <TextInput id={id('value')} label={percentage ? 'Percentage' : 'Amount'} required inputMode="decimal" value={form.method.value} onChange={(e) => editMethod({ value: e.target.value })} error={errorFor('applicationMethod.value')} help={percentage ? '0 to 100.' : undefined} autoComplete="off" />
            {!percentage && (currencies.length ? (
              <Select id={id('currency')} label="Currency" required value={form.method.currencyCode.toUpperCase()} onChange={(e) => editMethod({ currencyCode: e.target.value })} options={currencyOptions} error={errorFor('applicationMethod.currencyCode')} />
            ) : (
              <TextInput id={id('currency')} label="Currency" required maxLength={3} value={form.method.currencyCode} onChange={(e) => editMethod({ currencyCode: e.target.value })} error={errorFor('applicationMethod.currencyCode')} spellCheck={false} autoComplete="off" />
            ))}
          </div>
          <h4>What the discount applies to</h4>
          <p className="text-muted text-small">With no target rules the discount applies to everything it targets.</p>
          <RuleListEditor list="applicationMethod.targetRules" idPrefix="promotion-target" noun="target rule" rules={form.method.targetRules} onChange={(targetRules) => editMethod({ targetRules })} errorFor={errorFor} />
        </fieldset>
        {!readOnly && (
          <div className="inline">
            <Button type="submit" variant="primary" icon="content-save-outline" pending={write.isPending} pendingLabel="Saving…" disabled={(unknown && creating) || (!creating && !dirty && !unknown)}>
              {unknown && !creating ? 'Send again' : creating ? 'Create promotion' : 'Save promotion'}
            </Button>
          </div>
        )}
      </form>
    </Card>
  );
}
