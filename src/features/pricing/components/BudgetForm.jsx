import { useMemo, useState } from 'react';
import { isApiRequestError, isUnknownOutcome } from '@common/api/api-error.js';
import { Alert, Button, Card, ErrorState, FormErrorSummary, Select, TextInput, useNotify } from '@common/components/ui';
import { FORM_ERROR_KINDS, mapFieldErrors, toSummary } from '@common/utils/form-errors.js';
import { formatMoney } from '@common/utils/format.js';
import { usePutCampaignBudget } from '../hooks/usePricing.js';
import { BUDGET_TYPES, budgetSignature, checkBudget, isByAttribute, isSpend, toBudgetForm } from '../utils/campaign-form.js';
import { ATTRIBUTE_HELP } from '../utils/pricing-form.js';
import { reachOf } from '../utils/pricing-copy.js';
import { WriteError } from './WriteError.jsx';

const id = (name) => `budget-${name}`;

/**
 * A campaign's one active budget (`PUT /promotion-campaigns/{id}/budget`): creates it, or changes its limit. The
 * counters are shown and never written. The type, currency and attribute stay editable only while nothing was used
 * (the backend decides, with `409 budgetTypeLocked`); a limit below the usage is `409 limitBelowUsed`. The `PUT` is
 * replay-safe, so an unknown outcome locks the form and offers "Send again" with the same body.
 */
export function BudgetForm({ storeId, campaign, currencies, precisions, readOnly }) {
  const saved = campaign.budget;
  const [form, setForm] = useState(() => toBudgetForm(saved, precisions));
  const [initial, setInitial] = useState(() => budgetSignature(toBudgetForm(saved, precisions)));
  const [clientErrors, setClientErrors] = useState(null);
  const [sentBody, setSentBody] = useState(null);
  const put = usePutCampaignBudget(storeId, campaign.id);
  const { notify } = useNotify();
  const used = saved ? Number(saved.used) : 0;
  const hasUsage = used > 0;

  const unknown = isUnknownOutcome(put.error);
  const locked = put.isPending || unknown || readOnly;
  const dirty = budgetSignature(form) !== initial;
  const serverError = isApiRequestError(put.error) ? put.error : null;
  const formError = serverError && FORM_ERROR_KINDS.has(serverError.kind) ? serverError : null;
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: mapFieldErrors(formError) }, [formError]);
  const shown = clientErrors ?? summaryError;
  const errorFor = (key) => shown?.fieldErrors[key];
  const edit = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    if (put.error && !unknown) put.reset();
  };
  const send = (body) => {
    setSentBody(body);
    put.mutate(body, {
      onSuccess: (budget) => {
        notify({ tone: 'success', title: saved ? 'Budget saved' : 'Budget created', body: campaign.name });
        const next = toBudgetForm(budget, precisions);
        setForm(next);
        setInitial(budgetSignature(next));
        setClientErrors(null);
      },
    });
  };
  const submit = (event) => {
    event.preventDefault();
    if (readOnly) return undefined;
    if (unknown) return send(sentBody);
    if (saved && !dirty) return undefined;
    const { errors, body } = checkBudget(form, precisions);
    if (!body) return setClientErrors(toSummary(errors));
    setClientErrors(null);
    return send(body);
  };

  const spend = isSpend(form.type);
  const currency = form.currencyCode.trim().toUpperCase();
  const showUsed = saved && (saved.currencyCode ? formatMoney(saved.used, saved.currencyCode, { digits: precisions.get(saved.currencyCode) }) : String(saved.used));
  const options = [{ value: '', label: 'Choose a currency' }, ...[...new Set([...currencies.map((c) => c.code), ...(currency ? [currency] : [])])].map((c) => ({ value: c, label: c }))];
  const fieldIds = { type: id('type'), currencyCode: id('currency'), attribute: id('attribute'), limit: id('limit') };
  const labels = { type: 'Type', currencyCode: 'Currency', attribute: 'Attribute', limit: 'Limit' };

  return (
    <Card title="Budget">
      <form className="stack" onSubmit={submit} noValidate aria-label="Campaign budget">
        <p className="text-muted text-small">A campaign has one budget. It caps what its promotions may give away; checkout keeps the usage counters, and they cannot be changed here.</p>
        {saved && <p>Used so far: <strong>{showUsed}</strong>{isByAttribute(saved.type) && ' (the cap applies to each attribute value separately)'}</p>}
        {hasUsage && !readOnly && <Alert tone="info">The budget has been used, so its type, currency and attribute are fixed. Only the limit can change, and not below the usage.</Alert>}
        {unknown && (
          <Alert tone="danger" live="assertive" title="No answer from the server.">
            The budget may or may not have been saved. Send it again: saving the same budget twice changes nothing.
          </Alert>
        )}
        {serverError && !formError && !unknown && (reachOf(serverError) ? <WriteError error={serverError} /> : <ErrorState error={serverError} />)}
        <FormErrorSummary error={shown} fieldIds={fieldIds} labels={labels} />
        <fieldset className="stack fieldset--plain" disabled={locked}>
          <legend className="visually-hidden">Budget details</legend>
          <div className="form-grid">
            <Select id={id('type')} label="Type" required value={form.type} onChange={(e) => edit({ type: e.target.value, ...(isSpend(e.target.value) ? {} : { currencyCode: '' }), ...(isByAttribute(e.target.value) ? {} : { attribute: '' }) })} options={BUDGET_TYPES} disabled={hasUsage} />
            {spend && (currencies.length ? (
              <Select id={id('currency')} label="Currency" required value={currency} onChange={(e) => edit({ currencyCode: e.target.value })} options={options} error={errorFor('currencyCode')} disabled={hasUsage} />
            ) : (
              <TextInput id={id('currency')} label="Currency" required maxLength={3} value={form.currencyCode} onChange={(e) => edit({ currencyCode: e.target.value })} error={errorFor('currencyCode')} disabled={hasUsage} spellCheck={false} autoComplete="off" />
            ))}
            {isByAttribute(form.type) && <TextInput id={id('attribute')} label="Attribute" required maxLength={100} value={form.attribute} onChange={(e) => edit({ attribute: e.target.value })} error={errorFor('attribute')} help={ATTRIBUTE_HELP} disabled={hasUsage} spellCheck={false} autoComplete="off" />}
            <TextInput id={id('limit')} label="Limit" inputMode="decimal" value={form.limit} onChange={(e) => edit({ limit: e.target.value })} error={errorFor('limit')} help={spend ? 'Money, at the currency\'s precision. Empty for no cap.' : 'A whole number of uses. Empty for no cap.'} autoComplete="off" />
          </div>
        </fieldset>
        {!readOnly && (
          <div className="inline">
            <Button type="submit" variant="primary" icon="content-save-outline" pending={put.isPending} pendingLabel="Saving…" disabled={Boolean(saved) && !dirty && !unknown}>
              {unknown ? 'Send again' : saved ? 'Save budget' : 'Create budget'}
            </Button>
          </div>
        )}
      </form>
    </Card>
  );
}
