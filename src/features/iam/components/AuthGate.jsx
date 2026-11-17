import { DeviceVerificationPage } from '../pages/DeviceVerificationPage.jsx';
import { InvitePage } from '../pages/InvitePage.jsx';
import { MfaPage } from '../pages/MfaPage.jsx';
import { SignInPage } from '../pages/SignInPage.jsx';
import { useSession } from '../hooks/session-context.js';
import { SessionStatus } from '../utils/session-store.js';

/**
 * Renders the protected app only for a live session; every other state gets its auth screen.
 * This controls rendering only. The backend enforces authorization on every request.
 * TASK-005 replaces this switch with routes (/login, /login/mfa, /accept-invite) and guards.
 */
export function AuthGate({ children }) {
  const { status } = useSession();
  switch (status) {
    case SessionStatus.AUTHENTICATED:
      return children;
    case SessionStatus.SIGNING_IN:
      return (
        <main id="main-content" className="auth-layout">
          <p className="text-muted" role="status">Signing in…</p>
        </main>
      );
    case SessionStatus.MFA_PENDING:
      return <MfaPage />;
    case SessionStatus.DEVICE_PENDING:
      return <DeviceVerificationPage />;
    case SessionStatus.INVITE_PENDING:
      return <InvitePage />;
    default:
      return <SignInPage />;
  }
}

/** Shown in the app header for a signed-in user. Logout is client-side (no backend endpoint exists). */
export function SessionMenu() {
  const { phoneVerificationRequired, actions } = useSession();
  return (
    <div className="inline">
      {phoneVerificationRequired && <span className="badge badge--warning">Phone not verified</span>}
      <button className="button" type="button" onClick={() => actions.logout()}>Sign out</button>
    </div>
  );
}
