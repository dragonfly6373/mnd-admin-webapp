import { useMemo, useState } from 'react';
import { isApiRequestError } from '@common/api/api-error.js';
import { Alert, Button, Checkbox, Drawer, ErrorState, FormErrorSummary, Switch, TextArea, TextInput, useNotify } from '@common/components/ui';
import { StepUpCancelledError } from '@features/iam';
import { useCreateSalesChannel, useUpdateSalesChannel } from '../hooks/useStoreSettings.js';
import { channelFieldFor, createBody, toChannelDraft, updateBody, validateChannel } from '../utils/channel-form.js';

const FORM_KINDS = new Set(['validation', 'unprocessable', 'conflict']);
const fieldIds = { name: 'channel-name', description: 'channel-description', enabled: 'channel-enabled', locations: 'channel-other-locations' };
const labels = { name: 'Name', description: 'Description', enabled: 'Enabled', locations: 'Stock locations' };

function mapFieldErrors(error) {
  const result = {};
  for (const [path, messages] of Object.entries(error?.fieldErrors ?? {})) (result[channelFieldFor(path)] ??= []).push(...messages);
  return result;
}

/**
 * Create (`channel` null) or edit a shared sales channel. One save is one request with one step-up proof.
 * `locationChoices`: [{ id, label }] to tick; IDs not offered there can be typed in (`allowTypedIds`).
 */
export function ChannelDrawer({ storeId, channel, locationChoices, allowTypedIds, onClose }) {
  const [draft, setDraft] = useState(() => toChannelDraft(channel));
  const [clientErrors, setClientErrors] = useState(null); // { fieldErrors }, the summary's shape
  const create = useCreateSalesChannel(storeId);
  const update = useUpdateSalesChannel(storeId);
  const mutation = channel ? update : create;
  const { notify } = useNotify();

  const body = channel ? updateBody(channel, draft) : createBody(draft);
  const changed = channel ? body !== null : true;

  const serverError = isApiRequestError(mutation.error) ? mutation.error : null;
  const formError = serverError && FORM_KINDS.has(serverError.kind) ? serverError : null;
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: mapFieldErrors(formError) }, [formError]);
  const errorFor = (key) => clientErrors?.fieldErrors[key] ?? summaryError?.fieldErrors[key];

  const set = (key) => (event) => setDraft((d) => ({ ...d, [key]: event.target.value }));
  const toggleLocation = (id) => (event) =>
    setDraft((d) => ({ ...d, linked: event.target.checked ? [...d.linked, id] : d.linked.filter((x) => x !== id) }));

  // Offer every current link even when the location list cannot name it.
  const choices = [
    ...locationChoices,
    ...(channel?.stockLocationIds ?? []).filter((id) => !locationChoices.some((c) => c.id === id)).map((id) => ({ id, label: id })),
  ];

  const submit = (event) => {
    event.preventDefault();
    if (!changed) return;
    const errors = validateChannel(draft, channel);
    if (Object.keys(errors).length) {
      setClientErrors({ fieldErrors: Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, [v]])) });
      return;
    }
    setClientErrors(null);
    const variables = channel ? { channelId: channel.id, body } : body;
    mutation.mutate(variables, {
      onSuccess: (saved) => {
        notify({ tone: 'success', title: channel ? 'Sales channel saved' : 'Sales channel created', body: saved?.name ?? draft.name.trim() });
        onClose();
      },
      onError: (error) => {
        if (error instanceof StepUpCancelledError) notify({ tone: 'info', title: 'Not saved', body: 'Verification was cancelled. Your changes are still here.' });
      },
    });
  };

  const pending = mutation.isPending;
  return (
    <Drawer open title={channel ? `Edit ${channel.name}` : 'New sales channel'} onClose={() => !pending && onClose()}>
      <form className="stack" onSubmit={submit} noValidate aria-label={channel ? 'Edit sales channel' : 'New sales channel'}>
        <Alert tone="info">Sales channels are shared by every store, so a change here applies everywhere.</Alert>
        {serverError && !formError && <ErrorState error={serverError} />}
        <FormErrorSummary error={clientErrors ?? summaryError} fieldIds={fieldIds} labels={labels} />
        <TextInput id={fieldIds.name} label="Name" required maxLength={255} value={draft.name} onChange={set('name')} error={errorFor('name')} disabled={pending} data-autofocus />
        <TextArea
          id={fieldIds.description}
          label="Description"
          rows={3}
          value={draft.description}
          onChange={set('description')}
          error={errorFor('description')}
          disabled={pending}
          help={channel ? 'Leave empty to remove the description.' : undefined}
        />
        <Switch
          id={fieldIds.enabled}
          label="Enabled"
          checked={draft.enabled}
          onChange={(e) => setDraft((d) => ({ ...d, enabled: e.target.checked }))}
          error={errorFor('enabled')}
          disabled={pending}
          help="A channel that is a store's default cannot be disabled until that store picks another default."
        />
        <fieldset className="stack" disabled={pending}>
          <legend>Stock locations</legend>
          {choices.length === 0 && <p className="text-muted">No stock locations to choose from.</p>}
          {choices.map(({ id, label }) => (
            <Checkbox key={id} label={label} checked={draft.linked.includes(id)} onChange={toggleLocation(id)} />
          ))}
          {allowTypedIds && (
            <TextInput
              id={fieldIds.locations}
              label="Link other locations by ID"
              help="Stock location IDs, separated by commas."
              value={draft.otherLocationIds}
              onChange={set('otherLocationIds')}
              autoComplete="off"
              spellCheck={false}
            />
          )}
          {errorFor('locations') && (
            <p className="field-error" id="channel-locations-error">{errorFor('locations').join(' ')}</p>
          )}
          <p className="field-help">An unticked location stops fulfilling this channel. A store's default location cannot be removed from its default channel.</p>
        </fieldset>
        <div className="inline">
          <Button type="submit" variant="primary" icon="content-save-outline" pending={pending} pendingLabel="Saving…" disabled={!changed}>
            {channel ? 'Save channel' : 'Create channel'}
          </Button>
          <Button disabled={pending} onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Drawer>
  );
}
