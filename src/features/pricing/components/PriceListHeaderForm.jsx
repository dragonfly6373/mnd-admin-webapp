import { useEffect, useMemo, useState } from 'react';
import { isApiRequestError, isUnknownOutcome } from '@common/api/api-error.js';
import { Alert, Button, Card, ErrorState, FormErrorSummary, IconButton, Select, TextArea, TextInput, useNotify } from '@common/components/ui';
import { FORM_ERROR_KINDS, mapFieldErrors, toSummary } from '@common/utils/form-errors.js';
import { useCreatePriceList, useUpdatePriceList } from '../hooks/usePricing.js';
import { checkHeader, DESCRIPTION_MAX, headerSignature, newRule, TITLE_MAX, toHeader } from '../utils/price-list-form.js';
import { ATTRIBUTE_HELP, errorKey, pathKey, RULE_MAX } from '../utils/pricing-form.js';
import { PRICE_LIST_STATUS_OPTIONS, PRICE_LIST_TYPE_OPTIONS, reachOf } from '../utils/pricing-copy.js';
import { WriteError } from './WriteError.jsx';

const id = (key) => `price-list-${key.replaceAll('.', '-')}`;

/**
 * A price list's header and rules (`POST`/`PUT /price-lists`). Saving replaces the header and every rule; prices are
 * a separate card. A `PUT` is replay-safe, so an unknown outcome locks the form and offers "Send again" with the same
 * body; a `POST` is not, so it locks and asks the person to check the list before creating again (RULES §9).
 * @param {{ storeId: string, saved: object | null, onSaved: (detail: object, created: boolean) => void, onDirtyChange: (dirty: boolean) => void }} props
 */
export function PriceListHeaderForm({ storeId, saved, onSaved, onDirtyChange }) {
  const creating = !saved;
  const [form, setForm] = useState(() => toHeader(saved));
  const [initial, setInitial] = useState(() => headerSignature(toHeader(saved)));
  const [clientErrors, setClientErrors] = useState(null);
  const [sentBody, setSentBody] = useState(null);
  const create = useCreatePriceList(storeId);
  const update = useUpdatePriceList(storeId, saved?.id);
  const write = creating ? create : update;
  const { notify } = useNotify();

  const unknown = isUnknownOutcome(write.error);
  const locked = write.isPending || unknown;
  const dirty = headerSignature(form) !== initial;
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  const serverError = isApiRequestError(write.error) ? write.error : null;
  const formError = serverError && FORM_ERROR_KINDS.has(serverError.kind) ? serverError : null;
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: mapFieldErrors(formError, pathKey) }, [formError]);
  const shown = clientErrors ?? summaryError;
  const errorFor = (key) => shown?.fieldErrors[key];

  const fieldIds = { title: id('title'), description: id('description'), startsAt: id('startsAt'), endsAt: id('endsAt'), rules: id('add-rule') };
  const labels = { title: 'Title', description: 'Description', startsAt: 'Starts', endsAt: 'Ends', rules: 'Rules' };
  form.rules.forEach((_, i) => {
    for (const f of ['attribute', 'values']) {
      fieldIds[errorKey('rules', i, f)] = id(errorKey('rules', i, f));
      labels[errorKey('rules', i, f)] = `Rule ${i + 1} ${f}`;
    }
  });

  const edit = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    if (write.error && !unknown) write.reset();
  };
  const setRule = (key, patch) => edit({ rules: form.rules.map((r) => (r.key === key ? { ...r, ...patch } : r)) });

  const send = (body) => {
    setSentBody(body);
    write.mutate(body, {
      onSuccess: (detail) => {
        notify({ tone: 'success', title: creating ? 'Price list created' : 'Price list saved', body: detail.title });
        setInitial(headerSignature(toHeader(detail)));
        setClientErrors(null);
        onSaved(detail, creating);
      },
    });
  };

  const submit = (event) => {
    event.preventDefault();
    if (unknown && !creating) return send(sentBody);
    if (!creating && !dirty) return undefined;
    const { errors, body } = checkHeader(form);
    if (!body) return setClientErrors(toSummary(errors));
    setClientErrors(null);
    return send(body);
  };

  return (
    <Card title={creating ? 'New price list' : 'Details and rules'}>
      <form className="stack" onSubmit={submit} noValidate aria-label="Price list details">
        {unknown && (
          <Alert tone="danger" live="assertive" title="No answer from the server.">
            {creating
              ? 'The price list may or may not have been created. Check the list of price lists before creating it again, or you may end up with two.'
              : 'The change may or may not have been saved. Send it again: saving the same details twice changes nothing.'}
          </Alert>
        )}
        {serverError && !formError && !unknown && (reachOf(serverError) ? <WriteError error={serverError} /> : <ErrorState error={serverError} />)}
        <FormErrorSummary error={shown} fieldIds={fieldIds} labels={labels} />
        <fieldset className="stack fieldset--plain" disabled={locked}>
          <legend className="visually-hidden">Price list details</legend>
          <div className="form-grid">
            <TextInput id={id('title')} label="Title" required maxLength={TITLE_MAX} value={form.title} onChange={(e) => edit({ title: e.target.value })} error={errorFor('title')} autoComplete="off" />
            <Select id={id('type')} label="Type" required value={form.type} onChange={(e) => edit({ type: e.target.value })} options={PRICE_LIST_TYPE_OPTIONS} help="A sale list lowers prices; an override list replaces them." />
            <Select id={id('status')} label="Status" required value={form.status} onChange={(e) => edit({ status: e.target.value })} options={PRICE_LIST_STATUS_OPTIONS} help="Prices apply only while the list is active. Set it to draft to switch it off; lists cannot be deleted." />
            <TextInput id={id('startsAt')} label="Starts" type="datetime-local" value={form.startsAt} onChange={(e) => edit({ startsAt: e.target.value })} error={errorFor('startsAt')} help="Your local time. Leave empty to start at once." />
            <TextInput id={id('endsAt')} label="Ends" type="datetime-local" value={form.endsAt} onChange={(e) => edit({ endsAt: e.target.value })} error={errorFor('endsAt')} help="Leave empty for no end." />
          </div>
          <TextArea id={id('description')} label="Description" maxLength={DESCRIPTION_MAX} rows={3} value={form.description} onChange={(e) => edit({ description: e.target.value })} error={errorFor('description')} />
          <h3>Rules</h3>
          <p className="text-muted text-small">With no rules the list applies to everyone. A list with rules applies only when the context value of each attribute is one of its values; rules on customer_group_id are alternatives.</p>
          {form.rules.map((rule, index) => (
            <fieldset key={rule.key} className="stack">
              <legend>Rule {index + 1}</legend>
              <div className="form-grid">
                <TextInput id={id(errorKey('rules', index, 'attribute'))} label="Attribute" required maxLength={100} value={rule.attribute} onChange={(e) => setRule(rule.key, { attribute: e.target.value })} error={errorFor(errorKey('rules', index, 'attribute'))} help={ATTRIBUTE_HELP} spellCheck={false} autoComplete="off" />
                <TextArea id={id(errorKey('rules', index, 'values'))} label="Values" required rows={3} value={rule.values} onChange={(e) => setRule(rule.key, { values: e.target.value })} error={errorFor(errorKey('rules', index, 'values'))} help="One per line, or separated by commas." spellCheck={false} />
              </div>
              <div className="inline">
                <IconButton icon="delete-outline" label={`Remove rule ${index + 1}`} onClick={() => edit({ rules: form.rules.filter((r) => r.key !== rule.key) })} />
              </div>
            </fieldset>
          ))}
          {form.rules.length < RULE_MAX && (
            <div className="inline">
              <Button id={id('add-rule')} icon="plus" onClick={() => edit({ rules: [...form.rules, newRule()] })}>Add rule</Button>
            </div>
          )}
        </fieldset>
        <div className="inline">
          <Button type="submit" variant="primary" icon="content-save-outline" pending={write.isPending} pendingLabel="Saving…" disabled={(unknown && creating) || (!creating && !dirty && !unknown)}>
            {unknown && !creating ? 'Send again' : creating ? 'Create price list' : 'Save details'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
