import { useState } from 'react';
import { Button, Card, FormActions, TextInput, useNotify } from '@common/components/ui';
import { StepUpCancelledError } from '@features/iam';
import { useRoleAssignment } from '../hooks/usePlatformRoles.js';
import { describeRoleFailure } from '../utils/role-copy.js';

/**
 * Assigns a role to a staff user by typed user ID. confirmed by user decision 2026-12-04 (G): no HTTP user lookup exists in
 * store-api or mnd-iam-api (the E02-T16 lookup is an internal contract, and the role list returns IDs only), so the ID is typed.
 * A grant replay changes nothing and uses no proof, so sending it again is safe.
 */
export function RoleAssignmentForm({ role }) {
  const [userId, setUserId] = useState('');
  const [error, setError] = useState('');
  const grant = useRoleAssignment('grant', role.id);
  const { notify } = useNotify();
  const id = userId.trim();
  const submit = (event) => {
    event.preventDefault();
    if (!id) {
      setError('Enter the staff user ID.');
      return;
    }
    setError('');
    grant.mutate(id, {
      onSuccess: () => {
        notify({ tone: 'success', title: 'Role assigned', body: `${role.name} was assigned to ${id}.` });
        setUserId('');
      },
      onError: (failure) => {
        if (failure instanceof StepUpCancelledError) notify({ tone: 'info', title: 'Not assigned', body: 'Verification was cancelled.' });
        else notify({ tone: 'warning', title: 'Role not assigned', body: describeRoleFailure(failure) });
      },
    });
  };
  return (
    <Card title="Assign this role">
      <form className="stack" onSubmit={submit} noValidate aria-label="Assign role">
        <TextInput
          label="Staff user ID"
          help="The ID of an active staff user. Names and emails are not looked up. Assigning asks for a verification code."
          value={userId}
          error={error}
          disabled={grant.isPending}
          onChange={(e) => setUserId(e.target.value)}
        />
        <FormActions>
          <Button type="submit" variant="primary" pending={grant.isPending} pendingLabel="Assigning…">Assign role</Button>
        </FormActions>
      </form>
    </Card>
  );
}
