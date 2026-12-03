import { Alert, ConfirmDialog, useNotify } from '@common/components/ui';
import { StepUpCancelledError } from '@features/iam';
import { isUnknownOutcome } from '@common/api/api-error.js';
import { useRoleAssignment } from '../hooks/usePlatformRoles.js';
import { describeRoleFailure } from '../utils/role-copy.js';

/**
 * Confirms removing a role from one user, then asks for the step-up proof. A replay of an applied removal is a 404, so after
 * an unknown outcome (network or 5xx) the person is told to check the holders first. The last holder of the role management
 * permission cannot be removed (409).
 */
export function RoleRevokeDialog({ role, userId, onClose }) {
  const revoke = useRoleAssignment('revoke', role.id);
  const { notify } = useNotify();
  const unknown = isUnknownOutcome(revoke.error);
  const send = () =>
    revoke.mutate(userId, {
      onSuccess: () => {
        notify({ tone: 'success', title: 'Role removed', body: `${role.name} was removed from ${userId}.` });
        onClose();
      },
      onError: (failure) => {
        if (failure instanceof StepUpCancelledError) {
          notify({ tone: 'info', title: 'Not removed', body: 'Verification was cancelled.' });
          onClose();
        } else if (!isUnknownOutcome(failure)) {
          notify({ tone: 'warning', title: 'Role not removed', body: describeRoleFailure(failure) });
          onClose();
        }
      },
    });
  return (
    <ConfirmDialog open title="Remove this role?" confirmLabel={unknown ? 'Send again' : 'Remove role'} pendingLabel="Removing…" pending={revoke.isPending} onConfirm={send} onCancel={onClose}>
      <div className="stack">
        <p>
          <code className="text-mono">{userId}</code> loses the permissions of <strong>{role.name}</strong> on their next request. Removing the last
          holder of the role management permission is refused. You will be asked for a verification code.
        </p>
        {unknown && (
          <Alert tone="warning" live="assertive" title="No answer from the server.">
            The change may or may not have been made. Check the holders of this role first: if it was already removed, sending it again is refused.
          </Alert>
        )}
      </div>
    </ConfirmDialog>
  );
}
