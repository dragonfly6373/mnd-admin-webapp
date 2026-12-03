import { useState } from 'react';
import { Alert, Button, Checkbox, ConfirmDialog, DataTable, DateText, Dialog, EmptyState, ErrorState, LoadingState, Select, TextInput, useNotify } from '@common/components/ui';
import { useCreateSurveyShare, useGrantShareByEmail, useRevokeShareGrant, useRevokeSurveyShare, useShareGrants } from '../hooks/useSurveys.js';
import { AUDIENCE_OPTIONS, RELEASE_OPTIONS, releaseAllowed, toShareBody, validateShare } from '../utils/share-form.js';
import { describeSurveyFailure, isUnknownOutcome } from '../utils/survey-copy.js';

const BLANK = { audience: 'respondents', release: 'after_close', expiresAt: '', includeFeaturedText: false, subset: false, questionKeys: [] };

/** The token comes back once. It is shown here, copied on request, and never kept (not in the cache of the list). */
export function TokenDialog({ share, onClose }) {
  const { notify } = useNotify();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(share.token);
      notify({ tone: 'success', title: 'Token copied' });
    } catch {
      notify({ tone: 'warning', title: 'Could not copy', body: 'Select the token and copy it by hand.' });
    }
  };
  return (
    <Dialog open title="Copy the link token now" onClose={onClose} actions={<><Button onClick={copy}>Copy token</Button><Button variant="primary" onClick={onClose}>I have copied it</Button></>}>
      <div className="stack">
        <Alert tone="warning" title="This token is shown once.">It cannot be read again. If you lose it, revoke this link and make a new one.</Alert>
        <p><code className="text-mono">{share.token}</code></p>
        <p className="text-muted">The storefront opens the results when the token is added to its results address after a <code className="text-mono">#</code>. Whoever has the token and fits the audience can read the results, so send it only to the people you mean.</p>
      </div>
    </Dialog>
  );
}

/** A new link. Creating is not replay-safe (each call makes a link), so an unknown outcome locks the form. */
export function NewShareDialog({ storeId, survey, onClose, onCreated }) {
  const [form, setForm] = useState(BLANK);
  const [errors, setErrors] = useState({});
  const create = useCreateSurveyShare(storeId, survey.id);
  const unknown = isUnknownOutcome(create.error);
  const questions = survey.current?.questions ?? [];
  const textQuestions = questions.filter((q) => q.type === 'text');
  const edit = (patch) => setForm((f) => ({ ...f, ...patch }));
  const send = () => {
    const found = validateShare(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    create.mutate(toShareBody(form), { onSuccess: (share) => onCreated(share) });
  };
  const toggle = (key) => edit({ questionKeys: form.questionKeys.includes(key) ? form.questionKeys.filter((k) => k !== key) : [...form.questionKeys, key] });
  const serverError = create.error && !unknown ? describeSurveyFailure(create.error) : null;
  return (
    <Dialog open title="New results link" onClose={() => !create.isPending && onClose()} actions={(
      <>
        {!unknown && <Button variant="primary" pending={create.isPending} pendingLabel="Creating…" onClick={send}>Create link</Button>}
        <Button disabled={create.isPending} onClick={onClose}>{unknown ? 'Close' : 'Cancel'}</Button>
      </>
    )}
    >
      <div className="stack">
        <Select label="Who can open it" value={form.audience} onChange={(e) => edit({ audience: e.target.value, release: releaseAllowed(e.target.value, form.release) ? form.release : 'immediately' })} options={AUDIENCE_OPTIONS} help="Named staff are added after the link is made. Religion answers are never part of a shared result." />
        <Select label="When the results open" value={form.release} onChange={(e) => edit({ release: e.target.value })} options={RELEASE_OPTIONS.map((o) => ({ ...o, disabled: !releaseAllowed(form.audience, o.value) }))} error={errors.release} />
        <TextInput label="Expires" type="datetime-local" value={form.expiresAt} onChange={(e) => edit({ expiresAt: e.target.value })} error={errors.expiresAt} help="Your local time. Leave empty for no expiry." />
        <Checkbox label="Show only some questions" checked={form.subset} onChange={(e) => edit({ subset: e.target.checked })} />
        {form.subset && (
          <fieldset className="stack">
            <legend>Questions to show</legend>
            {questions.map((q) => <Checkbox key={q.key} label={q.label?.[survey.current.defaultLocale] ?? q.key} checked={form.questionKeys.includes(q.key)} onChange={() => toggle(q.key)} />)}
            {errors.questionKeys && <p className="field-error">{errors.questionKeys}</p>}
          </fieldset>
        )}
        <Checkbox label="Include featured text answers" checked={form.includeFeaturedText} onChange={(e) => edit({ includeFeaturedText: e.target.checked })} help={textQuestions.length === 0 ? 'This survey has no text question.' : 'Only answers you feature are shown, never the others. Shown when enough people answered.'} />
        {serverError && <Alert tone="danger">{serverError}</Alert>}
        {unknown && <Alert tone="warning" live="assertive" title="No answer from the server.">The link may or may not have been made. Close this window and check the list before making another: making it again could leave two links.</Alert>}
      </div>
    </Dialog>
  );
}

export function RevokeShareDialog({ storeId, surveyId, share, onClose }) {
  const revoke = useRevokeSurveyShare(storeId, surveyId);
  const { notify } = useNotify();
  const unknown = isUnknownOutcome(revoke.error);
  const send = () => revoke.mutate(share.id, {
    onSuccess: () => { notify({ tone: 'success', title: 'Link revoked' }); onClose(); },
    onError: (error) => {
      if (isUnknownOutcome(error)) return;
      notify({ tone: 'warning', title: 'Not revoked', body: describeSurveyFailure(error) });
      onClose();
    },
  });
  return (
    <ConfirmDialog open title="Revoke this link?" confirmLabel={unknown ? 'Send again' : 'Revoke link'} pendingLabel="Revoking…" pending={revoke.isPending} onConfirm={send} onCancel={onClose}>
      <p>Revoking is final: the token stops working at once and cannot be turned back on. Make a new link if you need one.</p>
      {unknown && <Alert tone="warning" live="assertive" title="No answer from the server.">Revoking again is safe.</Alert>}
    </ConfirmDialog>
  );
}

/** The named staff of a restricted link. The backend returns user IDs only, and an address is never echoed back. */
export function GrantsDialog({ storeId, surveyId, share, onClose }) {
  const grants = useShareGrants(storeId, surveyId, share.id);
  const add = useGrantShareByEmail(storeId, surveyId, share.id);
  const remove = useRevokeShareGrant(storeId, surveyId, share.id);
  const [email, setEmail] = useState('');
  const { notify } = useNotify();
  const live = !share.revokedAt;
  const submit = (event) => {
    event.preventDefault();
    const address = email.trim();
    if (!address) return;
    add.mutate(address, { onSuccess: () => { setEmail(''); notify({ tone: 'success', title: 'Person added' }); } });
  };
  const addError = add.error && !isUnknownOutcome(add.error)
    ? (add.error.kind === 'not-found' ? 'No active staff member has that address. Only staff of the platform can be named.' : describeSurveyFailure(add.error))
    : null;
  let body;
  if (grants.isPending) body = <LoadingState label="Loading the people…" />;
  else if (grants.error) body = <ErrorState error={grants.error} onRetry={() => grants.refetch()} />;
  else {
    body = (
      <DataTable
        caption="People who can open this link"
        columns={[
          { id: 'user', header: 'Staff ID', rowHeader: true, cell: (g) => <code className="text-mono">{g.userId}</code> },
          { id: 'added', header: 'Added', cell: (g) => <DateText value={g.createdAt} /> },
          { id: 'actions', header: 'Actions', cell: (g) => <Button disabled={!live || remove.isPending} onClick={() => remove.mutate(g.userId, { onError: (error) => notify({ tone: 'warning', title: 'Not removed', body: describeSurveyFailure(error) }) })}>Remove</Button> },
        ]}
        rows={grants.data}
        getRowId={(g) => g.userId}
        getRowLabel={(g) => `person ${g.userId}`}
        empty={<EmptyState title="Nobody yet"><p className="text-muted">Until you add someone, nobody can open this link.</p></EmptyState>}
      />
    );
  }
  return (
    <Dialog open title="People who can open this link" onClose={onClose} actions={<Button onClick={onClose}>Close</Button>}>
      <div className="stack">
        {body}
        {live && (
          <form className="stack" onSubmit={submit} noValidate>
            <TextInput label="Staff email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} help="The address is used to find the person and is not stored or shown again." error={addError} />
            <div className="form-actions"><Button type="submit" variant="primary" pending={add.isPending} pendingLabel="Adding…" disabled={!email.trim()}>Add person</Button></div>
            {isUnknownOutcome(add.error) && <Alert tone="warning" live="assertive" title="No answer from the server.">Adding the same person again is safe.</Alert>}
          </form>
        )}
      </div>
    </Dialog>
  );
}
