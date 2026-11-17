import { useId, useState } from 'react';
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
        <div className={`alert alert--${notice.tone}`} role="status">
          <p>{notice.text}</p>
        </div>
      )}
      <AuthFailure failure={failure} />
      {signInKind === 'redirect' && (
        <div className="inline">
          <button className="button button--primary" type="button" onClick={() => actions.signIn({ returnTo: location.state?.from ?? '/' })} disabled={busy}>
            {busy ? 'Redirecting…' : 'Continue to sign in'}
          </button>
        </div>
      )}
      {signInKind === 'manual' && <DevIdTokenForm busy={busy} onSubmit={actions.signInWithIdToken} />}
      {signInKind === 'unavailable' && (
        <div className="alert alert--danger" role="alert">
          <p>Sign-in is not configured for this deployment. Set VITE_OIDC_ISSUER and VITE_OIDC_CLIENT_ID and rebuild.</p>
        </div>
      )}
    </AuthPanel>
  );
}

/** DEV ONLY: shown when no IdP is configured in a dev build. The backend still verifies the token. */
function DevIdTokenForm({ busy, onSubmit }) {
  const id = useId();
  const [idToken, setIdToken] = useState('');
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        if (idToken.trim()) onSubmit(idToken);
      }}
    >
      <div className="alert alert--warning" role="note">
        <p><strong>Development sign-in.</strong> No identity provider is configured, so paste an OIDC ID token from the backend's configured issuer. Production builds never show this form.</p>
      </div>
      <div className="field">
        <label className="field-label" htmlFor={id}>OIDC ID token</label>
        <textarea id={id} className="field-control text-mono" rows={4} value={idToken} onChange={(e) => setIdToken(e.target.value)} required spellCheck={false} autoComplete="off" />
      </div>
      <div className="inline">
        <button className="button button--primary" type="submit" disabled={busy || !idToken.trim()}>
          {busy ? 'Signing in…' : 'Sign in with token'}
        </button>
      </div>
    </form>
  );
}
