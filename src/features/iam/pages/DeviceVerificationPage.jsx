import { useState } from 'react';
import { AuthFailure } from '../components/AuthFailure.jsx';
import { AuthPanel } from '../components/AuthPanel.jsx';
import { CodeField } from '../components/CodeField.jsx';
import { useSession } from '../hooks/session-context.js';

/** Device-pending: first sign-in on this browser for an account with a verified phone (ADR-029 §2.5). */
export function DeviceVerificationPage() {
  const { busy, failure, device, actions } = useSession();
  const [code, setCode] = useState('');

  if (!device) {
    return (
      <AuthPanel title="Verify this device" description="This browser is new for your account. We will text a 6-digit code to your account phone.">
        <AuthFailure failure={failure} />
        <div className="inline">
          <button className="button button--primary" type="button" disabled={busy} onClick={() => actions.requestDeviceCode()}>
            {busy ? 'Sending…' : 'Send code'}
          </button>
          <button className="button" type="button" disabled={busy} onClick={() => actions.restart()}>Start over</button>
        </div>
      </AuthPanel>
    );
  }

  return (
    <AuthPanel title="Verify this device" description={`Enter the 6-digit code sent to ${device.maskedPhone}.`}>
      <form className="stack" onSubmit={(event) => { event.preventDefault(); actions.submitDeviceCode(code); }}>
        <AuthFailure failure={failure} />
        <CodeField label="Verification code" value={code} onChange={setCode} invalid={Boolean(failure)} disabled={busy} autoFocus help="After verifying, this browser is remembered and you will not need a code next time." />
        <div className="inline">
          <button className="button button--primary" type="submit" disabled={busy || !code}>
            {busy ? 'Verifying…' : 'Verify'}
          </button>
          <button className="button" type="button" disabled={busy} onClick={() => { setCode(''); actions.requestDeviceCode(); }}>Send a new code</button>
          <button className="button" type="button" disabled={busy} onClick={() => actions.restart()}>Start over</button>
        </div>
      </form>
    </AuthPanel>
  );
}
