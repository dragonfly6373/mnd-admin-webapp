import { Alert } from '@common/components/ui/Alert.jsx';
import { Button } from '@common/components/ui/Button.jsx';
import { Popover } from '@common/components/ui/Popover.jsx';
import { useSession } from '../hooks/session-context.js';

const timeFormat = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });

/**
 * Header account menu on the shared Popover (a disclosure, not an ARIA menu): session end time,
 * phone-verification notice, sign out. There is no profile endpoint yet (GET /iam/me is requested),
 * so no name or email is shown.
 */
export function AccountMenu() {
  const { expiresAt, phoneVerificationRequired, actions } = useSession();
  return (
    <div className="inline">
      {phoneVerificationRequired && <span className="badge badge--warning">Phone not verified</span>}
      <Popover label="Account" buttonProps={{ icon: 'account-circle' }}>
        {({ close }) => (
          <>
            <p className="text-small text-muted">Signed in</p>
            {expiresAt && (
              <p className="text-small">
                Your session ends at <time dateTime={expiresAt}>{timeFormat.format(new Date(expiresAt))}</time>. You will need to sign in again then.
              </p>
            )}
            {phoneVerificationRequired && (
              <Alert tone="warning" className="text-small">
                Your account phone is not verified. Until it is, new-device checks and phone verification codes are not available.
              </Alert>
            )}
            <Button
              icon="logout"
              onClick={() => {
                close();
                actions.logout();
              }}
            >
              Sign out
            </Button>
          </>
        )}
      </Popover>
    </div>
  );
}
