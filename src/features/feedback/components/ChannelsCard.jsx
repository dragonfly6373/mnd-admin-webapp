import { useState } from 'react';
import { isApiRequestError } from '@common/api/api-error.js';
import { Alert, Badge, Button, Card, DataTable, EmptyState, ErrorState, LoadingState, TextInput, useNotify } from '@common/components/ui';
import { useCreateSurveyChannel, useSurveyChannels, useUpdateSurveyChannel } from '../hooks/useSurveys.js';
import { describeSurveyFailure, isUnknownOutcome } from '../utils/survey-copy.js';
import { toChannelBody, validateChannel } from '../utils/target-form.js';

const EMPTY = { code: '', label: '', maxResponses: '' };

function NewChannel({ storeId, surveyId }) {
  const [draft, setDraft] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const create = useCreateSurveyChannel(storeId, surveyId);
  const { notify } = useNotify();
  const unknown = isUnknownOutcome(create.error);
  const server = isApiRequestError(create.error) ? create.error.fieldErrors : {};
  const set = (key) => (e) => setDraft((d) => ({ ...d, [key]: e.target.value }));
  const submit = (event) => {
    event.preventDefault();
    const found = validateChannel(draft);
    setErrors(found);
    if (Object.keys(found).length) return;
    create.mutate(toChannelBody(draft), {
      onSuccess: (saved) => { setDraft(EMPTY); notify({ tone: 'success', title: 'Link created', body: saved.path }); },
    });
  };
  return (
    <form className="stack" onSubmit={submit} noValidate>
      <div className="form-grid">
        <TextInput label="Placement code" value={draft.code} onChange={set('code')} error={errors.code ?? server.code?.[0]} disabled={unknown} />
        <TextInput label="Name" value={draft.label} onChange={set('label')} error={errors.label ?? server.label?.[0]} disabled={unknown} />
        <TextInput label="Response limit (optional)" inputMode="numeric" value={draft.maxResponses} onChange={set('maxResponses')} error={errors.maxResponses ?? server.maxResponses?.[0]} disabled={unknown} />
      </div>
      {create.error && !unknown && <Alert tone="danger">{describeSurveyFailure(create.error)}</Alert>}
      {unknown && <Alert tone="warning" live="assertive" title="No answer from the server.">The link may have been created. Check the list below before adding it again.</Alert>}
      <div className="form-actions"><Button type="submit" pending={create.isPending} pendingLabel="Creating…" disabled={unknown}>Add link</Button></div>
    </form>
  );
}

function ChannelRow({ storeId, surveyId, channel }) {
  const update = useUpdateSurveyChannel(storeId, surveyId);
  const { notify } = useNotify();
  const next = channel.status === 'active' ? 'disabled' : 'active';
  const flip = () => update.mutate(
    { channelId: channel.id, body: { version: channel.version, status: next } },
    { onError: (error) => notify({ tone: 'warning', title: 'Link not changed', body: describeSurveyFailure(error) }) },
  );
  return <Button onClick={flip} pending={update.isPending} pendingLabel="Saving…">{next === 'disabled' ? 'Disable' : 'Enable'}</Button>;
}

/** Public links of an always-on customer survey (TASK-029 slice 4, backend E16-T15). No QR image: see the task file. */
export function ChannelsCard({ storeId, survey }) {
  const channels = useSurveyChannels(storeId, survey.id);
  const { notify } = useNotify();
  const copy = async (path) => {
    try {
      await navigator.clipboard.writeText(path);
      notify({ tone: 'success', title: 'Path copied', body: 'Add the storefront address in front of it.' });
    } catch {
      notify({ tone: 'warning', title: 'Could not copy', body: path });
    }
  };
  let body;
  if (channels.isPending) body = <LoadingState label="Loading the links…" />;
  else if (channels.error) body = <ErrorState error={channels.error} onRetry={() => channels.refetch()} />;
  else {
    body = (
      <DataTable
        caption="Public links"
        columns={[
          { id: 'label', header: 'Name', rowHeader: true, cell: (c) => <>{c.label}<p className="text-small text-muted"><code className="text-mono">{c.code}</code></p></> },
          { id: 'path', header: 'Link path', cell: (c) => <><code className="text-mono">{c.path}</code>{' '}<Button onClick={() => copy(c.path)}>Copy</Button></> },
          { id: 'status', header: 'Status', cell: (c) => <Badge tone={c.status === 'active' ? 'success' : 'neutral'}>{c.status === 'active' ? 'Active' : 'Disabled'}</Badge> },
          { id: 'responses', header: 'Responses', align: 'end', cell: (c) => (c.maxResponses ? `${c.responses} / ${c.maxResponses}` : c.responses) },
          { id: 'action', header: 'Change', cell: (c) => <ChannelRow storeId={storeId} surveyId={survey.id} channel={c} /> },
        ]}
        rows={channels.data}
        getRowId={(c) => c.id}
        getRowLabel={(c) => `link ${c.label}`}
        empty={<EmptyState title="No links"><p className="text-muted">Add a link for each place you want to collect answers, such as a table card or a receipt.</p></EmptyState>}
      />
    );
  }
  return (
    <Card title="Public links">
      <div className="stack">
        <p className="text-muted">A link lets people answer without an order. Each placement gets its own link so results can be broken down by channel. Disabling a link stops its answers; it is not deleted.</p>
        {body}
        <NewChannel storeId={storeId} surveyId={survey.id} />
      </div>
    </Card>
  );
}
