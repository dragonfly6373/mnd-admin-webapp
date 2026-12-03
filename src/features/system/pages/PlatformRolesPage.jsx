import { Link } from 'react-router';
import { Alert, DataTable, EmptyState, LinkButton } from '@common/components/ui';
import { RolesNotice } from '../components/RolesNotice.jsx';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { useCanGrantRoles, useIamRoutesLive, usePlatformRoles } from '../hooks/usePlatformRoles.js';
import { AUDIT_PATH, rolePath } from '../utils/role-copy.js';

function RoleTable() {
  const roles = usePlatformRoles();
  const live = useIamRoutesLive();
  return (
    <div className="stack">
      {live && (
        <PageActions>
          <LinkButton to={AUDIT_PATH}>Permission audit</LinkButton>
        </PageActions>
      )}
      <p className="text-muted">
        Platform roles bundle platform permissions. Open a role to see its permissions and who holds it, and to assign or remove it.
        Creating or editing a role is not offered here: the backend only lets you assign the roles that exist.
      </p>
      <Alert tone="info" title="Holders are shown by user ID.">The backend returns IDs only, never names or emails.</Alert>
      <DataTable
        caption="Platform roles"
        columns={[
          { id: 'name', header: 'Role', rowHeader: true, cell: (r) => <Link to={rolePath(r.id)}>{r.name}</Link> },
          { id: 'code', header: 'Code', cell: (r) => <code className="text-mono">{r.code}</code> },
          { id: 'permissions', header: 'Permissions', align: 'end', cell: (r) => r.permissions.length },
          { id: 'holders', header: 'Holders', align: 'end', cell: (r) => r.holderUserIds.length },
        ]}
        rows={roles.data ?? []}
        getRowId={(r) => r.id}
        getRowLabel={(r) => `role ${r.name}`}
        loading={roles.isFetching}
        error={roles.error}
        onRetry={() => roles.refetch()}
        empty={<EmptyState title="No platform roles"><p className="text-muted">The platform has no roles yet.</p></EmptyState>}
      />
    </div>
  );
}

/** /system/roles: the platform roles (TASK-032, backend E02-T15; served by mnd-iam-api after the cutover under the same path). */
export function PlatformRolesPage() {
  const can = useCanGrantRoles();
  return can ? <RoleTable /> : <RolesNotice />;
}

export default PlatformRolesPage;
