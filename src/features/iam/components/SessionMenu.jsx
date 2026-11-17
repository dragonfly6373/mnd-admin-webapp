import { useSession } from '../hooks/session-context.js';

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
