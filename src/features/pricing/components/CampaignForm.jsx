import { useEffect, useMemo, useState } from 'react';
import { isApiRequestError, isUnknownOutcome } from '@common/api/api-error.js';
import { Alert, Button, Card, ErrorState, FormErrorSummary, TextArea, TextInput, useNotify } from '@common/components/ui';
import { FORM_ERROR_KINDS, mapFieldErrors, toSummary } from '@common/utils/form-errors.js';
import { useCreateCampaign, useUpdateCampaign } from '../hooks/usePricing.js';
import { campaignSignature, checkCampaign, DESCRIPTION_MAX, IDENTIFIER_MAX, isStaffWritable, NAME_MAX, toCampaignForm } from '../utils/campaign-form.js';
import { pathKey } from '../utils/pricing-form.js';
import { reachOf } from '../utils/pricing-copy.js';
import { WriteError } from './WriteError.jsx';

const id = (name) => `campaign-${name}`;

/**
 * A standard campaign (`POST`/`PUT /promotion-campaigns`): name, identifier and window. The budget is a separate card.
 * A credit-retention campaign funds wallet bonuses and stays operator-managed, so it is shown read only. Unknown
 * outcomes follow the same rule as the other pricing forms (a `PUT` is sent again, a `POST` is checked first).
 */
export function CampaignForm({ storeId, saved, onSaved, onDirtyChange }) {
  const creating = !saved;
  const [form, setForm] = useState(() => toCampaignForm(saved));
  const [initial, setInitial] = useState(() => campaignSignature(toCampaignForm(saved)));
  const [clientErrors, setClientErrors] = useState(null);
  const [sentBody, setSentBody] = useState(null);
  const create = useCreateCampaign(storeId);
  const update = useUpdateCampaign(storeId, saved?.id);
  const write = creating ? create : update;
  const { notify } = useNotify();
  const readOnly = !isStaffWritable(saved);

  const unknown = isUnknownOutcome(write.error);
  const locked = write.isPending || unknown || readOnly;
  const dirty = campaignSignature(form) !== initial;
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

  const send = (body) => {
    setSentBody(body);
    write.mutate(body, {
      onSuccess: (detail) => {
        notify({ tone: 'success', title: creating ? 'Campaign created' : 'Campaign saved', body: detail.name });
        setInitial(campaignSignature(toCampaignForm(detail)));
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
    const { errors, body } = checkCampaign(form);
    if (!body) return setClientErrors(toSummary(errors));
    setClientErrors(null);
    return send(body);
  };

  const fieldIds = { name: id('name'), campaignIdentifier: id('identifier'), description: id('description'), startsAt: id('startsAt'), endsAt: id('endsAt') };
  const labels = { name: 'Name', campaignIdentifier: 'Identifier', description: 'Description', startsAt: 'Starts', endsAt: 'Ends' };

  return (
    <Card title={creating ? 'New campaign' : 'Campaign'}>
      <form className="stack" onSubmit={submit} noValidate aria-label="Campaign">
        {readOnly && <Alert tone="info" title="Read only">This campaign funds wallet bonuses, so only the system changes it. Staff can read it.</Alert>}
        {unknown && (
          <Alert tone="danger" live="assertive" title="No answer from the server.">
            {creating ? 'The campaign may or may not have been created. Check the list of campaigns before creating it again.' : 'The change may or may not have been saved. Send it again: saving the same campaign twice changes nothing.'}
          </Alert>
        )}
        {serverError && !formError && !unknown && (reachOf(serverError) ? <WriteError error={serverError} /> : <ErrorState error={serverError} />)}
        <FormErrorSummary error={shown} fieldIds={fieldIds} labels={labels} />
        <fieldset className="stack fieldset--plain" disabled={locked}>
          <legend className="visually-hidden">Campaign details</legend>
          <div className="form-grid">
            <TextInput id={id('name')} label="Name" required maxLength={NAME_MAX} value={form.name} onChange={(e) => edit({ name: e.target.value })} error={errorFor('name')} autoComplete="off" />
            <TextInput id={id('identifier')} label="Identifier" required maxLength={IDENTIFIER_MAX} value={form.campaignIdentifier} onChange={(e) => edit({ campaignIdentifier: e.target.value })} error={errorFor('campaignIdentifier')} help="Unique among campaigns." spellCheck={false} autoComplete="off" />
            <TextInput id={id('startsAt')} label="Starts" type="datetime-local" value={form.startsAt} onChange={(e) => edit({ startsAt: e.target.value })} error={errorFor('startsAt')} help="Your local time. Leave empty to start at once." />
            <TextInput id={id('endsAt')} label="Ends" type="datetime-local" value={form.endsAt} onChange={(e) => edit({ endsAt: e.target.value })} error={errorFor('endsAt')} help="Leave empty for no end." />
          </div>
          <TextArea id={id('description')} label="Description" maxLength={DESCRIPTION_MAX} rows={3} value={form.description} onChange={(e) => edit({ description: e.target.value })} error={errorFor('description')} />
        </fieldset>
        {!readOnly && (
          <div className="inline">
            <Button type="submit" variant="primary" icon="content-save-outline" pending={write.isPending} pendingLabel="Saving…" disabled={(unknown && creating) || (!creating && !dirty && !unknown)}>
              {unknown && !creating ? 'Send again' : creating ? 'Create campaign' : 'Save campaign'}
            </Button>
          </div>
        )}
      </form>
    </Card>
  );
}
