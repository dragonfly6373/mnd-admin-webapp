import { Alert, DataTable, EmptyState } from '@common/components/ui';
import { AccessDeniedPage } from '@features/iam';
import { RequireStore } from '../components/RequireStore.jsx';
import { useCurrentStore } from '../hooks/store-context.js';
import { useStoreRoles } from '../hooks/useStoreSettings.js';

export const TEAM_CODES = Object.freeze(['store.roles.manage', 'store.roles.grant']);

function Roles({ storeId }) {
  const { permissions } = useCurrentStore();
  const allowed = TEAM_CODES.some((code) => permissions.includes(code));
  // No request without a code the backend accepts for the read (it answers 403 otherwise).
  const roles = useStoreRoles(allowed ? storeId : null);
  if (!allowed || roles.error?.kind === 'forbidden') return <AccessDeniedPage />;
  return (
    <div className="stack">
      <p className="text-muted">The roles of this store and the permissions each one grants. This view is read only.</p>
      <Alert tone="info" title="Members are not shown yet.">
        The backend lists roles and their permissions but not who holds them, and it has no members list. Granting roles, creating roles and invitations come after the identity service takes over these routes.
      </Alert>
      <DataTable
        caption="Store roles"
        columns={[
          { id: 'name', header: 'Role', rowHeader: true, cell: (r) => r.name },
          { id: 'code', header: 'Code', cell: (r) => <code className="text-mono">{r.code}</code> },
          { id: 'description', header: 'Description', cell: (r) => r.description || <span className="text-muted">None</span> },
          {
            id: 'permissions',
            header: 'Permissions',
            cell: (r) => (
              <details>
                <summary>{r.permissions.length} {r.permissions.length === 1 ? 'permission' : 'permissions'}</summary>
                <ul>
                  {r.permissions.map((code) => (
                    <li key={code}><code className="text-mono">{code}</code></li>
                  ))}
                </ul>
              </details>
            ),
          },
        ]}
        rows={roles.data ?? []}
        getRowId={(r) => r.id}
        getRowLabel={(r) => `role ${r.name}`}
        loading={roles.isFetching}
        error={roles.error}
        onRetry={() => roles.refetch()}
        empty={<EmptyState title="No roles"><p className="text-muted">This store has no roles.</p></EmptyState>}
      />
    </div>
  );
}

/** /settings/team: the store's roles and their permissions, read only (TASK-047 slice 1, backend ADR-028). */
export function TeamPage() {
  return <RequireStore>{(storeId) => <Roles key={storeId} storeId={storeId} />}</RequireStore>;
}

export default TeamPage;
