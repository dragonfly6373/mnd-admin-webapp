import { useState } from 'react';
import { isUnknownOutcome } from '@common/api/api-error.js';
import { Alert, Button, Checkbox, ConfirmDialog, Dialog, TextInput, useNotify } from '@common/components/ui';
import { StepUpCancelledError } from '@features/iam';
import { useCreateApiKey, useRevokeApiKey, useUpdateApiKey } from '../hooks/useApiKeys.js';
import { channelDiff, checkChannelCount, checkTitle, describeKeyFailure, linkableChannels, updateBody } from '../utils/api-key-form.js';

const channelName = (channels, id) => channels.find((c) => c.id === id)?.name ?? id;

/** The token comes back once. It is shown here, copied on request, and never kept (not in a cache or the list). */
export function TokenDialog({ created, onClose }) {
  const { notify } = useNotify();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(created.token);
      notify({ tone: 'success', title: 'Key copied' });
    } catch {
      notify({ tone: 'warning', title: 'Could not copy', body: 'Select the key and copy it by hand.' });
    }
  };
  return (
    <Dialog open title="Copy the key now" onClose={onClose} actions={<><Button onClick={copy}>Copy key</Button><Button variant="primary" onClick={onClose}>I have copied it</Button></>}>
      <div className="stack">
        <Alert tone="warning" title="This key is shown once.">It cannot be read again. If you lose it, revoke this key and make a new one.</Alert>
        <p><code className="text-mono">{created.token}</code></p>
        <p className="text-muted">A publishable key identifies a storefront. Put it in the storefront's settings, not anywhere private.</p>
      </div>
    </Dialog>
  );
}

function ChannelPicker({ channels, selected, onToggle, disabled, extra = [] }) {
  const choices = [...linkableChannels(channels).map((c) => ({ id: c.id, label: c.name })), ...extra.filter((id) => !linkableChannels(channels).some((c) => c.id === id)).map((id) => ({ id, label: `${channelName(channels, id)} (disabled)` }))];
  return (
    <fieldset className="stack" disabled={disabled}>
      <legend>Sales channels</legend>
      {choices.length === 0 && <p className="text-muted">There are no enabled sales channels to open.</p>}
      {choices.map(({ id, label }) => (
        <Checkbox key={id} label={label} checked={selected.includes(id)} onChange={(e) => onToggle(id, e.target.checked)} />
      ))}
    </fieldset>
  );
}

const toggled = (list, id, on) => (on ? [...list, id] : list.filter((x) => x !== id));

/** A new key. Creating is not replay-safe (each call makes a key), so an unknown outcome locks the form. */
export function NewKeyDialog({ storeId, channels, onClose, onCreated }) {
  const [title, setTitle] = useState('');
  const [selected, setSelected] = useState([]);
  const [error, setError] = useState(null);
  const create = useCreateApiKey(storeId);
  const unknown = isUnknownOutcome(create.error);
  const failure = create.error && !unknown && !(create.error instanceof StepUpCancelledError) ? describeKeyFailure(create.error, 'Creating a key') : null;
  const send = () => {
    const found = checkTitle(title) ?? checkChannelCount(selected);
    setError(found);
    if (found) return;
    create.mutate({ title: title.trim(), ...(selected.length ? { salesChannelIds: selected } : {}) }, { onSuccess: (created) => onCreated(created) });
  };
  return (
    <Dialog
      open
      title="New publishable key"
      onClose={() => !create.isPending && onClose()}
      actions={(
        <>
          <Button variant="primary" onClick={send} pending={create.isPending} pendingLabel="Creating…" disabled={unknown}>Create key</Button>
          <Button onClick={onClose} disabled={create.isPending}>{unknown ? 'Close' : 'Cancel'}</Button>
        </>
      )}
    >
      <div className="stack">
        {unknown && <Alert tone="danger" title="No answer from the server.">The key may have been created. Close this and check the list before making another.</Alert>}
        {failure && <Alert tone="danger" title={failure.title}>{failure.body}</Alert>}
        <TextInput label="Title" required maxLength={255} value={title} onChange={(e) => setTitle(e.target.value)} error={error ? [error] : undefined} disabled={create.isPending || unknown} help="For example the name of the storefront that will use it." data-autofocus />
        <ChannelPicker channels={channels} selected={selected} onToggle={(id, on) => setSelected((s) => toggled(s, id, on))} disabled={create.isPending || unknown} />
        <p className="field-help">You can change the channels later. Making a key asks you to verify it is you.</p>
      </div>
    </Dialog>
  );
}

/** Link and unlink channels in one change (one proof). A revoked key can only lose links. */
export function KeyChannelsDialog({ storeId, apiKey, channels, onClose }) {
  const [selected, setSelected] = useState(apiKey.salesChannelIds);
  const update = useUpdateApiKey(storeId);
  const { notify } = useNotify();
  const diff = channelDiff(apiKey, selected);
  const body = updateBody(diff);
  const revoked = Boolean(apiKey.revokedAt);
  const unknown = isUnknownOutcome(update.error);
  const failure = update.error && !unknown && !(update.error instanceof StepUpCancelledError) ? describeKeyFailure(update.error, 'Changing a key') : null;
  const tooMany = checkChannelCount(diff.add) ?? checkChannelCount(diff.remove);
  const save = () =>
    update.mutate({ keyId: apiKey.id, body }, {
      onSuccess: () => { notify({ tone: 'success', title: 'Key channels saved', body: apiKey.title }); onClose(); },
      onError: (error) => { if (error instanceof StepUpCancelledError) notify({ tone: 'info', title: 'Not saved', body: 'Verification was cancelled. Your changes are still here.' }); },
    });
  const toggle = (id, on) => setSelected((s) => (revoked && on ? s : toggled(s, id, on)));
  return (
    <Dialog
      open
      title={`Channels of ${apiKey.title}`}
      onClose={() => !update.isPending && onClose()}
      actions={(
        <>
          <Button variant="primary" onClick={save} pending={update.isPending} pendingLabel="Saving…" disabled={!body || Boolean(tooMany)}>Save channels</Button>
          <Button onClick={onClose} disabled={update.isPending}>Cancel</Button>
        </>
      )}
    >
      <div className="stack">
        {revoked && <Alert tone="info">This key is revoked. It can lose channels but cannot gain any.</Alert>}
        {unknown && <Alert tone="danger" title="No answer from the server.">The change may or may not have been made. Check the list, then try again: the same change is safe to repeat.</Alert>}
        {failure && <Alert tone="danger" title={failure.title}>{failure.body}</Alert>}
        {tooMany && <Alert tone="warning">{tooMany}</Alert>}
        <ChannelPicker channels={channels} selected={selected} onToggle={toggle} disabled={update.isPending} extra={apiKey.salesChannelIds} />
      </div>
    </Dialog>
  );
}

/** Revoking stops the key for good. The store refuses while the key still opens an enabled channel. */
export function RevokeKeyDialog({ storeId, apiKey, channels, onClose }) {
  const revoke = useRevokeApiKey(storeId);
  const { notify } = useNotify();
  const linked = apiKey.salesChannelIds.map((id) => channelName(channels, id));
  const confirm = () =>
    revoke.mutate(apiKey.id, {
      onSuccess: () => notify({ tone: 'success', title: 'Key revoked', body: apiKey.title }),
      onError: (error) => {
        if (error instanceof StepUpCancelledError) notify({ tone: 'info', title: 'Not revoked', body: 'Verification was cancelled.' });
        else { const f = describeKeyFailure(error, 'Revoking a key'); notify({ tone: 'warning', title: f.title, body: f.body }); }
      },
      onSettled: onClose,
    });
  return (
    <ConfirmDialog open title={`Revoke ${apiKey.title}?`} confirmLabel="Revoke key" pendingLabel="Revoking…" pending={revoke.isPending} onConfirm={confirm} onCancel={onClose}>
      <p>A storefront that uses this key stops working at once. This cannot be undone: make a new key to replace it.</p>
      {linked.length > 0 && <p>It still opens: {linked.join(', ')}. The store refuses to revoke a key that opens an enabled channel, so unlink those channels first.</p>}
    </ConfirmDialog>
  );
}
