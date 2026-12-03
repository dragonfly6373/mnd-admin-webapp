import { useState } from 'react';
import { Alert, Button, Card, ConfirmDialog, FormActions, Select, useNotify } from '@common/components/ui';
import { StepUpCancelledError } from '@features/iam';
import { isUnknownOutcome } from '@common/api/api-error.js';
import { usePermissionCatalog, useRolePermissionChange } from '../hooks/usePlatformRoles.js';
import { describePermissionFailure, isTemplateRefusal } from '../utils/role-copy.js';

/**
 * Add and remove platform permissions on a role (TASK-032 slice c; mnd-iam-api only, so the page renders it only when
 * VITE_IAM_ROUTES_LIVE is on and the person holds `platform.roles.manage`). Both changes need a step-up proof. The role view cannot
 * say which codes come from the role template, so every code has a Remove control; a `templatePermission` 409 shows its reason and
 * hides that code's control for the rest of the visit.
 */
export function RolePermissionEditor({ role }) {
  const catalog = usePermissionCatalog(true);
  const add = useRolePermissionChange('add', role.id);
  const remove = useRolePermissionChange('remove', role.id);
  const { notify } = useNotify();
  const [code, setCode] = useState('');
  const [removing, setRemoving] = useState(null);
  const [locked, setLocked] = useState(() => new Set());
  const options = (catalog.data ?? []).filter((p) => !role.permissions.includes(p.code));
  const unknown = isUnknownOutcome(remove.error);

  const submitAdd = (event) => {
    event.preventDefault();
    if (!code) return;
    add.mutate(code, {
      onSuccess: () => {
        notify({ tone: 'success', title: 'Permission added', body: `${code} was added to ${role.name}.` });
        setCode('');
      },
      onError: (failure) => {
        if (failure instanceof StepUpCancelledError) notify({ tone: 'info', title: 'Not added', body: 'Verification was cancelled.' });
        else notify({ tone: 'warning', title: 'Permission not added', body: describePermissionFailure(failure) });
      },
    });
  };

  const sendRemove = () =>
    remove.mutate(removing, {
      onSuccess: () => {
        notify({ tone: 'success', title: 'Permission removed', body: `${removing} was removed from ${role.name}.` });
        setRemoving(null);
      },
      onError: (failure) => {
        if (failure instanceof StepUpCancelledError) {
          notify({ tone: 'info', title: 'Not removed', body: 'Verification was cancelled.' });
          setRemoving(null);
        } else if (!isUnknownOutcome(failure)) {
          if (isTemplateRefusal(failure)) setLocked((prev) => new Set(prev).add(removing));
          notify({ tone: 'warning', title: 'Permission not removed', body: describePermissionFailure(failure) });
          setRemoving(null);
        }
      },
    });

  return (
    <Card title="Change permissions">
      <div className="stack">
        <ul aria-label={`Remove permissions of ${role.name}`} className="stack">
          {role.permissions.length === 0 && <li className="text-muted">No permissions to remove.</li>}
          {role.permissions.map((p) => (
            <li key={p}>
              <code className="text-mono">{p}</code>{' '}
              {locked.has(p) ? <span className="text-muted">Part of the role template</span> : <Button onClick={() => setRemoving(p)} aria-label={`Remove permission ${p}`}>Remove</Button>}
            </li>
          ))}
        </ul>
        <form className="stack" onSubmit={submitAdd} noValidate aria-label="Add permission">
          <Select
            label="Permission to add"
            help="Codes from the platform catalog that this role does not carry. Adding asks for a verification code."
            value={code}
            disabled={add.isPending || catalog.isPending}
            onChange={(e) => setCode(e.target.value)}
            options={[{ value: '', label: catalog.isPending ? 'Loading…' : 'Choose a permission' }, ...options.map((p) => ({ value: p.code, label: p.description ? `${p.code}: ${p.description}` : p.code }))]}
          />
          {catalog.error && <Alert tone="warning" title="The permission catalog could not be loaded.">Reload the page to try again.</Alert>}
          <FormActions>
            <Button type="submit" variant="primary" disabled={!code} pending={add.isPending} pendingLabel="Adding…">Add permission</Button>
          </FormActions>
        </form>
      </div>
      {removing && (
        <ConfirmDialog open title="Remove this permission?" confirmLabel={unknown ? 'Send again' : 'Remove permission'} pendingLabel="Removing…" pending={remove.isPending} onConfirm={sendRemove} onCancel={() => setRemoving(null)}>
          <div className="stack">
            <p>
              <strong>{role.name}</strong> loses <code className="text-mono">{removing}</code> for every holder on their next request. Permissions of the
              role template cannot be removed. You will be asked for a verification code.
            </p>
            {unknown && (
              <Alert tone="warning" live="assertive" title="No answer from the server.">
                The change may or may not have been made. Check the permissions of this role first: if it was already removed, sending it again is refused.
              </Alert>
            )}
          </div>
        </ConfirmDialog>
      )}
    </Card>
  );
}
