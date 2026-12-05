import { useState } from 'react';
import { Alert, Button, Card, Checkbox, ConfirmDialog, DataTable, EmptyState, Tooltip, useNotify } from '@common/components/ui';
import { StepUpCancelledError } from '@features/iam';
import { isUnknownOutcome } from '@common/api/api-error.js';
import { usePermissionCatalog, useRolePermissionChange } from '../hooks/usePlatformRoles.js';
import { NOT_AVAILABLE_YET } from '../utils/role-capabilities.js';
import { describePermissionFailure, isTemplateRefusal, permissionTitle } from '../utils/role-copy.js';
import { AddPermissionDialog } from './AddPermissionDialog.jsx';

const noop = () => {};

/**
 * The permissions of one role as ONE table: title (readable name, the code below), description (from the catalog), and, for a person
 * who may change the role, actions: an On/Off switch and Delete. "Add permission" opens the picker.
 *
 * On/Off means "keep the permission listed but grant nothing while Off" (user decision 2026-12-05). IAM has no such state yet, so
 * the switch shows On, is aria-disabled and says "Not available yet". Off is never mapped to Delete.
 * Delete = the remove call: one confirmation, then step-up. The role view cannot tell template permissions, so every code has Delete;
 * a `templatePermission` 409 shows its reason and replaces that code's Delete for the rest of the visit.
 * `live` (VITE_IAM_ROUTES_LIVE) is needed for the catalog read and the changes; `editable` also needs `platform.roles.manage`.
 */
export function RolePermissionTable({ role, live, editable }) {
  const catalog = usePermissionCatalog(live);
  const remove = useRolePermissionChange('remove', role.id);
  const { notify } = useNotify();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [locked, setLocked] = useState(() => new Set());
  const unknown = isUnknownOutcome(remove.error);
  const described = new Map((catalog.data ?? []).map((p) => [p.code, p.description]));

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

  const columns = [
    {
      id: 'title',
      header: 'Permission',
      rowHeader: true,
      cell: (code) => (
        <>
          <strong>{permissionTitle(code)}</strong>
          <div className="text-small text-muted"><code className="text-mono">{code}</code></div>
        </>
      ),
    },
    { id: 'description', header: 'Description', cell: (code) => described.get(code) || <span className="text-muted">None</span> },
  ];
  if (editable) {
    columns.push({
      id: 'actions',
      header: 'Actions',
      cell: (code) => (
        <div className="row-actions">
          <Tooltip content={NOT_AVAILABLE_YET}>
            <Checkbox switch label="On" checked onChange={noop} aria-disabled="true" aria-label={`${permissionTitle(code)}: on (switching is not available yet)`} />
          </Tooltip>
          {locked.has(code) ? (
            <span className="text-muted">Part of the role template</span>
          ) : (
            <Button icon="delete-outline" variant="danger" onClick={() => setRemoving(code)} aria-label={`Delete permission ${code}`}>Delete</Button>
          )}
        </div>
      ),
    });
  }

  return (
    <Card
      title="Permissions"
      actions={editable && <Button variant="primary" icon="plus" onClick={() => setAdding(true)}>Add permission</Button>}
    >
      <DataTable
        caption={`Permissions of ${role.name}`}
        stacked
        columns={columns}
        rows={role.permissions}
        getRowId={(code) => code}
        getRowLabel={(code) => `permission ${code}`}
        empty={<EmptyState title="No permissions"><p className="text-muted">This role carries no permissions.</p></EmptyState>}
      />
      {adding && <AddPermissionDialog role={role} catalog={catalog} onClose={() => setAdding(false)} />}
      {removing && (
        <ConfirmDialog open title="Delete this permission?" confirmLabel={unknown ? 'Send again' : 'Delete permission'} pendingLabel="Deleting…" pending={remove.isPending} onConfirm={sendRemove} onCancel={() => setRemoving(null)}>
          <div className="stack">
            <p>
              <strong>{role.name}</strong> loses <code className="text-mono">{removing}</code> for every holder on their next request. Permissions of the
              role template cannot be deleted. You will be asked for a verification code.
            </p>
            {unknown && (
              <Alert tone="warning" live="assertive" title="No answer from the server.">
                The change may or may not have been made. Check the permissions of this role first: if it was already deleted, sending it again is refused.
              </Alert>
            )}
          </div>
        </ConfirmDialog>
      )}
    </Card>
  );
}
