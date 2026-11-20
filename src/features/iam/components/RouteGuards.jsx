// Route guards (TASK-005). They decide what renders and where to navigate; the backend still authorizes
// every request, so a 403 can always happen (handled by the page's ErrorState or AccessDeniedPage).
import { Navigate, Outlet, useLocation } from 'react-router';
import { LoadingState } from '@common/components/feedback/LoadingState.jsx';
import { useAccess } from '../hooks/useAccess.js';
import { useSession } from '../hooks/session-context.js';
import { AccessDeniedPage } from '../pages/AccessDeniedPage.jsx';
import { pathForStatus, safeReturnPath } from '../utils/access.js';
import { SessionStatus } from '../utils/session-store.js';

export function SigningIn() {
  return (
    <main id="main-content" className="auth-layout">
      <p className="text-muted" role="status">Signing in…</p>
    </main>
  );
}

const here = (location) => `${location.pathname}${location.search}${location.hash}`;

/**
 * Parent route of everything protected. A live session renders the child routes. Every other status is sent to
 * its own step: sign-in (remembering where the user was, so an expired session returns there), MFA, device
 * check, or the pending invite.
 */
export function RequireSession() {
  const { status } = useSession();
  const location = useLocation();
  if (status === SessionStatus.SIGNING_IN) return <SigningIn />;
  const target = pathForStatus(status);
  if (target === null) return <Outlet />;
  // After an explicit sign-out the next person should start at home, not on the previous user's page.
  const state = target === '/login' && status !== SessionStatus.LOGGED_OUT ? { from: here(location) } : undefined;
  return <Navigate to={target} replace state={state} />;
}

/**
 * Wraps one public auth step (/login, /login/mfa, /login/device, /accept-invite). It shows the step only when the
 * session is in it. Otherwise it moves to the right step, or (signed in) back to the safe return location.
 */
export function AuthStepRoute({ path, children }) {
  const { status } = useSession();
  const location = useLocation();
  if (status === SessionStatus.SIGNING_IN) return <SigningIn />;
  const target = pathForStatus(status);
  if (target === null) {
    const destination = path === '/accept-invite' ? '/' : safeReturnPath(location.state?.from);
    return <Navigate to={destination} replace />;
  }
  if (target !== path) return <Navigate to={target} replace state={location.state} />;
  return children;
}

/** /auth/callback: the IdP redirect is processed before the first render (app bootstrap); wait for it. */
export function CallbackRoute() {
  const { status } = useSession();
  if (status === SessionStatus.SIGNING_IN) return <SigningIn />;
  return <Navigate to={pathForStatus(status) ?? '/'} replace />;
}

/**
 * Per-route permission check against GET /iam/me (TASK-020). A missing permission renders the access-denied page
 * in place, keeping the URL. While /iam/me loads, a permission rule waits; if it failed, the route renders and the
 * backend's 403 decides (TASK-005 D1).
 */
export function RequireAccess({ rule, children }) {
  const { evaluate, isLoading } = useAccess();
  const verdict = evaluate(rule);
  if (verdict === 'denied') return <AccessDeniedPage />;
  if (verdict === 'unverified' && isLoading) return <LoadingState label="Checking your access…" />;
  return children;
}
