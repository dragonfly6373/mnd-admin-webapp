import { useState } from 'react';
import { useParams } from 'react-router';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { Button, Card, DataTable, EmptyState, ErrorState, KeyValueList, LinkButton, LoadingState } from '@common/components/ui';
import { RolePermissionEditor } from '../components/RolePermissionEditor.jsx';
import { RoleAssignmentForm } from '../components/RoleAssignmentForm.jsx';
import { RoleRevokeDialog } from '../components/RoleRevokeDialog.jsx';
import { RolesNotice } from '../components/RolesNotice.jsx';
import { useCanGrantRoles, useCanManageRoles, useIamRoutesLive, usePlatformRoles } from '../hooks/usePlatformRoles.js';
import { ROLES_LIST } from '../utils/role-copy.js';

function RoleDetail({ role }) {
  const [removing, setRemoving] = useState(null);
  const live = useIamRoutesLive();
  const canManage = useCanManageRoles();
  const editable = live && canManage;
  return (
    <div className="stack">
      <PageActions>
        <LinkButton to={ROLES_LIST}>Back to roles</LinkButton>
      </PageActions>
      <Card title="Role">
        <KeyValueList
          items={[
            { term: 'Name', value: role.name },
            { term: 'Code', value: <code className="text-mono">{role.code}</code> },
            { term: 'Description', value: role.description || <span className="text-muted">None</span> },
          ]}
        />
      </Card>
      <Card title="Permissions">
        {role.permissions.length === 0 ? (
          <p className="text-muted">This role carries no permissions.</p>
        ) : (
          <ul aria-label={`Permissions of ${role.name}`} className="stack">
            {role.permissions.map((code) => (
              <li key={code}><code className="text-mono">{code}</code></li>
            ))}
          </ul>
        )}
      </Card>
      {editable && <RolePermissionEditor role={role} />}
      <Card title="Holders">
        <DataTable
          caption={`Holders of ${role.name}`}
          columns={[
            { id: 'user', header: 'User ID', rowHeader: true, cell: (id) => <code className="text-mono">{id}</code> },
            { id: 'actions', header: 'Actions', align: 'end', cell: (id) => <Button onClick={() => setRemoving(id)} aria-label={`Remove ${role.name} from ${id}`}>Remove</Button> },
          ]}
          rows={role.holderUserIds}
          getRowId={(id) => id}
          getRowLabel={(id) => `holder ${id}`}
          empty={<EmptyState title="No holders"><p className="text-muted">Nobody holds this role yet.</p></EmptyState>}
        />
      </Card>
      <RoleAssignmentForm role={role} />
      {removing && <RoleRevokeDialog key={removing} role={role} userId={removing} onClose={() => setRemoving(null)} />}
    </div>
  );
}

function Detail({ roleId }) {
  const roles = usePlatformRoles();
  if (roles.isPending) return <LoadingState label="Loading the role…" />;
  if (roles.error) return <ErrorState error={roles.error} onRetry={() => roles.refetch()} />;
  const role = roles.data.find((r) => r.id === roleId);
  if (!role) {
    return (
      <EmptyState title="Role not found" actions={<LinkButton to={ROLES_LIST}>Back to roles</LinkButton>}>
        <p className="text-muted">It does not exist, or it was removed.</p>
      </EmptyState>
    );
  }
  return <RoleDetail role={role} />;
}

/** /system/roles/:roleId: one platform role with its permissions (TASK-032). There is no per-role read, so it reads the list. */
export function PlatformRolePage() {
  const { roleId } = useParams();
  const can = useCanGrantRoles();
  if (!can) return <RolesNotice />;
  return <Detail key={roleId} roleId={roleId} />;
}

export default PlatformRolePage;
