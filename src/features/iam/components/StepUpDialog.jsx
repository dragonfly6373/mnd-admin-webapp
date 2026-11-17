import { useState } from 'react';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { Button } from '@common/components/ui/Button.jsx';
import { Dialog } from '@common/components/ui/Dialog.jsx';
import { completeStepUp, completeStepUpWithTotp, requestStepUp } from '../api/auth-api.js';
import { AuthFailure } from './AuthFailure.jsx';
import { CodeField } from './CodeField.jsx';

/**
 * Earns a single-use, 5-minute, action-bound proof (ADR-029 §2.6) by a phone code or an authenticator code.
 * Built on the shared Dialog (native modal): focus moves in and returns to the opener; Escape cancels, except while
 * a request is in flight.
 */
export function StepUpDialog({ action, targetRef, onVerified, onCancel }) {
  const client = useApiClient();
  const [method, setMethod] = useState(null); // 'phone' | 'totp'
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(null);

  const run = async (call) => {
    setBusy(true);
    setFailure(null);
    try {
      return await call();
    } catch (error) {
      setFailure({ step: 'step-up', error });
      return null;
    } finally {
      setBusy(false);
    }
  };

  const sendPhoneCode = async () => {
    setMethod('phone');
    setCode('');
    const sent = await run(() => requestStepUp(client, { action, targetRef }));
    if (sent) setChallenge(sent);
  };

  const verify = async (event) => {
    event.preventDefault();
    const proof = await run(() =>
      method === 'totp'
        ? completeStepUpWithTotp(client, { action, targetRef, code })
        : completeStepUp(client, { challengeId: challenge.challengeId, code }),
    );
    if (proof) onVerified(proof.stepUpToken);
  };

  const codeStep = method === 'totp' || (method === 'phone' && challenge);

  const description = !codeStep
    ? 'This change needs an extra check. Choose how to get a verification code.'
    : method === 'phone'
      ? `Enter the 6-digit code sent to ${challenge.maskedPhone}.`
      : 'Enter the 6-digit code from your authenticator app.';

  return (
    <Dialog open title="Confirm it's you" description={description} showCloseButton={false} onClose={() => !busy && onCancel()}>
      <form className="stack" onSubmit={verify}>
        <AuthFailure failure={failure} />
        {codeStep && (
          <CodeField label="Verification code" value={code} onChange={setCode} invalid={Boolean(failure)} disabled={busy} autoFocus />
        )}
        <div className="inline">
          {codeStep ? (
            <Button type="submit" variant="primary" pending={busy} pendingLabel="Verifying…" disabled={!code}>
              Verify
            </Button>
          ) : (
            <>
              <Button variant="primary" pending={busy} pendingLabel="Sending…" onClick={sendPhoneCode}>
                Text me a code
              </Button>
              <Button disabled={busy} onClick={() => { setMethod('totp'); setFailure(null); }}>
                Use authenticator app
              </Button>
            </>
          )}
          {method === 'phone' && challenge && (
            <Button disabled={busy} onClick={sendPhoneCode}>Send a new code</Button>
          )}
          <Button disabled={busy} onClick={onCancel}>Cancel</Button>
        </div>
      </form>
    </Dialog>
  );
}
