import { Alert, DataTable, EmptyState, LinkButton } from '@common/components/ui';
import { CapabilityButton } from '../components/CapabilityButton.jsx';
import { RolesNotice } from '../components/RolesNotice.jsx';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { useCanGrantRoles, useIamRoutesLive, usePlatformRoles } from '../hooks/usePlatformRoles.js';
import { NOT_AVAILABLE_YET, useRoleCapabilities } from '../utils/role-capabilities.js';
import { AUDIT_PATH, rolePath } from '../utils/role-copy.js';

function RoleTable() {
  const roles = usePlatformRoles();
  const live = useIamRoutesLive();
  const capabilities = useRoleCapabilities();
  return (
    <div className="stack">
      {live && (
        <PageActions>
          <LinkButton to={AUDIT_PATH}>Permission audit</LinkButton>
        </PageActions>
      )}
      <p className="text-muted">
        Platform roles bundle platform permissions. Edit a role to change its permissions and to manage who holds it.
        Creating a role, renaming it, publishing it and removing it are not available yet: they wait for the identity service.
      </p>
      <Alert tone="info" title="Holders are shown by user ID.">The backend returns IDs only, never names or emails.</Alert>
      <DataTable
        caption="Platform roles"
        stacked
        columns={[
          {
            id: 'name',
            header: 'Role',
            rowHeader: true,
            cell: (r) => (
              <>
                <strong>{r.name}</strong>
                <div className="text-small text-muted"><code className="text-mono">{r.code}</code></div>
              </>
            ),
          },
          { id: 'description', header: 'Description', cell: (r) => r.description || <span className="text-muted">None</span> },
          { id: 'members', header: 'Members', align: 'end', cell: (r) => r.holderUserIds.length },
          {
            id: 'actions',
            header: 'Actions',
            cell: (r) => (
              <div className="row-actions">
                <LinkButton to={rolePath(r.id)} icon="pencil-outline" aria-label={`Edit role ${r.name}`}>Edit</LinkButton>
                <CapabilityButton available={capabilities.publish} hint={NOT_AVAILABLE_YET} icon="upload" label={`Publish role ${r.name}`}>Publish</CapabilityButton>
                <CapabilityButton available={capabilities.removeRole} hint={NOT_AVAILABLE_YET} icon="delete-outline" variant="danger" label={`Remove role ${r.name}`}>Remove</CapabilityButton>
              </div>
            ),
          },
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
