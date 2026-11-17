import { useState } from 'react';
import { AuthFailure } from '../components/AuthFailure.jsx';
import { AuthPanel } from '../components/AuthPanel.jsx';
import { CodeField } from '../components/CodeField.jsx';
import { useSession } from '../hooks/session-context.js';

/** MFA-pending: a 6-digit authenticator code, or a single-use recovery code. */
export function MfaPage() {
  const { busy, failure, actions } = useSession();
  const [useRecovery, setUseRecovery] = useState(false);
  const [value, setValue] = useState('');

  const submit = (event) => {
    event.preventDefault();
    actions.submitMfa(useRecovery ? { recoveryCode: value } : { code: value });
  };

  return (
    <AuthPanel
      title="Two-step verification"
      description={useRecovery ? 'Enter one of your recovery codes. Each code works once.' : 'Enter the 6-digit code from your authenticator app.'}
    >
      <form className="stack" onSubmit={submit}>
        <AuthFailure failure={failure} />
        {useRecovery ? (
          <CodeField key="recovery" label="Recovery code" value={value} onChange={setValue} invalid={Boolean(failure)} disabled={busy} autoFocus pattern=".{16,40}" maxLength={40} inputMode="text" autoComplete="off" />
        ) : (
          <CodeField key="totp" label="Authentication code" value={value} onChange={setValue} invalid={Boolean(failure)} disabled={busy} autoFocus />
        )}
        <div className="inline">
          <button className="button button--primary" type="submit" disabled={busy || !value}>
            {busy ? 'Verifying…' : 'Verify'}
          </button>
          <button className="button" type="button" disabled={busy} onClick={() => { setUseRecovery(!useRecovery); setValue(''); }}>
            {useRecovery ? 'Use authenticator code' : 'Use a recovery code'}
          </button>
          <button className="button" type="button" disabled={busy} onClick={() => actions.restart()}>Start over</button>
        </div>
      </form>
    </AuthPanel>
  );
}
