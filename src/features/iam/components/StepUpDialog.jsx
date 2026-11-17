import { useEffect, useRef, useState } from 'react';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { completeStepUp, completeStepUpWithTotp, requestStepUp } from '../api/auth-api.js';
import { Button } from '@common/components/ui/Button.jsx';
import { AuthFailure } from './AuthFailure.jsx';
import { CodeField } from './CodeField.jsx';

/**
 * Earns a single-use, 5-minute, action-bound proof (ADR-029 §2.6) by a phone code or an authenticator code.
 * Native modal <dialog>: the browser contains focus and closes on Escape (which counts as cancel).
 */
export function StepUpDialog({ action, targetRef, onVerified, onCancel }) {
  const client = useApiClient();
  const dialogRef = useRef(null);
  const [method, setMethod] = useState(null); // 'phone' | 'totp'
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (typeof dialog.showModal === 'function' && !dialog.open) dialog.showModal();
    else dialog.setAttribute('open', '');
    return () => dialog.open && dialog.close?.();
  }, []);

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

  return (
    <dialog
      ref={dialogRef}
      className="dialog"
      aria-labelledby="step-up-title"
      aria-describedby="step-up-description"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <form className="stack" onSubmit={verify}>
        <h2 id="step-up-title">Confirm it's you</h2>
        <p id="step-up-description" className="text-muted">
          {!codeStep && 'This change needs an extra check. Choose how to get a verification code.'}
          {method === 'phone' && challenge && `Enter the 6-digit code sent to ${challenge.maskedPhone}.`}
          {method === 'totp' && 'Enter the 6-digit code from your authenticator app.'}
        </p>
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
    </dialog>
  );
}
