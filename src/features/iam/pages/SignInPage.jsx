import { Alert } from '@common/components/ui/Alert.jsx';
import { Button } from '@common/components/ui/Button.jsx';
import { TextArea } from '@common/components/ui/Field.jsx';
import { useState } from 'react';
import { useLocation } from 'react-router';
import { AuthFailure } from '../components/AuthFailure.jsx';
import { AuthPanel } from '../components/AuthPanel.jsx';
import { useSession } from '../hooks/session-context.js';
import { SessionStatus } from '../utils/session-store.js';

const NOTICE = {
  [SessionStatus.EXPIRED]: { tone: 'warning', text: 'Your session expired. Sign in again to continue.' },
  [SessionStatus.LOGGED_OUT]: { tone: 'success', text: 'You signed out.' },
};

/** Anonymous, expired and logged-out states. */
export function SignInPage() {
  const { status, busy, failure, hasPendingInvite, signInKind, actions } = useSession();
  const location = useLocation();
  const notice = !failure && NOTICE[status];

  return (
    <AuthPanel
      title="Sign in"
      description={hasPendingInvite ? 'Sign in to accept your invitation.' : 'Use your organization account to open the store admin.'}
    >
      {notice && (
        <Alert tone={notice.tone} live="polite">{notice.text}</Alert>
      )}
      <AuthFailure failure={failure} />
      {signInKind === 'redirect' && (
        <div className="inline">
          <Button variant="primary" pending={busy} pendingLabel="Redirecting…" onClick={() => actions.signIn({ returnTo: location.state?.from ?? '/' })}>
            Continue to sign in
          </Button>
        </div>
      )}
      {signInKind === 'manual' && <DevIdTokenForm busy={busy} onSubmit={actions.signInWithIdToken} />}
      {signInKind === 'unavailable' && (
        <Alert tone="danger" live="assertive">
          Sign-in is not configured for this deployment. Set VITE_OIDC_ISSUER and VITE_OIDC_CLIENT_ID and rebuild.
        </Alert>
      )}
    </AuthPanel>
  );
}

/** DEV ONLY: shown when no IdP is configured in a dev build. The backend still verifies the token. */
function DevIdTokenForm({ busy, onSubmit }) {
  const [idToken, setIdToken] = useState('');
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        if (idToken.trim()) onSubmit(idToken);
      }}
    >
      <Alert tone="warning" title="Development sign-in." role="note">
        No identity provider is configured, so paste an OIDC ID token from the backend's configured issuer. Production builds never show this form.
      </Alert>
      <TextArea label="OIDC ID token" className="text-mono" rows={4} value={idToken} onChange={(e) => setIdToken(e.target.value)} required spellCheck={false} autoComplete="off" />
      <div className="inline">
        <Button type="submit" variant="primary" pending={busy} pendingLabel="Signing in…" disabled={!idToken.trim()}>
          Sign in with token
        </Button>
      </div>
    </form>
  );
}
