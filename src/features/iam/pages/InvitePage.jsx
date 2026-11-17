import { useNotify } from '@common/components/notifications/NotificationProvider.jsx';
import { AuthFailure } from '../components/AuthFailure.jsx';
import { AuthPanel } from '../components/AuthPanel.jsx';
import { useSession } from '../hooks/session-context.js';

/** Invite-pending: a signed-in user who arrived from an invitation link must accept or dismiss it first. */
export function InvitePage() {
  const { busy, failure, actions } = useSession();
  const { notify } = useNotify();
  const accept = async () => {
    if (await actions.acceptInvite()) {
      notify({ tone: 'success', title: 'Invitation accepted', body: 'Your new roles are active.' });
    }
  };
  return (
    <AuthPanel title="Accept invitation" description="You were invited to join a store team. Accepting adds the invited roles to your account.">
      <AuthFailure failure={failure} />
      <div className="inline">
        <button className="button button--primary" type="button" disabled={busy} onClick={accept}>
          {busy ? 'Accepting…' : 'Accept invitation'}
        </button>
        <button className="button" type="button" disabled={busy} onClick={() => actions.dismissInvite()}>Not now</button>
      </div>
    </AuthPanel>
  );
}
