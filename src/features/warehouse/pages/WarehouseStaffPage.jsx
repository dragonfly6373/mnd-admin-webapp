import { useState } from 'react';
import { Alert, DataTable, EmptyState } from '@common/components/ui';
import { AccessDeniedPage } from '@features/iam';
import { groupMembers, hasHolders, RequireStore, useCurrentStore, useStoreRoles } from '@features/storeconfig';
import { StaffScopeDrawer } from '../components/StaffScopeDrawer.jsx';
import { useWarehouseLocations } from '../hooks/useWarehouse.js';
import { WarehouseCodes } from '../utils/warehouse-copy.js';

function Staff({ storeId }) {
  const { permissions } = useCurrentStore();
  const allowed = permissions.includes(WarehouseCodes.ROLES_MANAGE);
  // No request without the code the backend needs (it answers 403 otherwise).
  const roles = useStoreRoles(allowed ? storeId : null);
  const locations = useWarehouseLocations(storeId, { enabled: allowed });
  const [identityId, setIdentityId] = useState(null);
  if (!allowed || roles.error?.kind === 'forbidden') return <AccessDeniedPage />;
  const members = groupMembers(roles.data ?? []);

  return (
    <div className="stack">
      <p className="text-muted">
        Limit who may work at which location. A person with no limit works at every location; a limited person sees and changes only the locations chosen here. The server enforces it.
      </p>
      {roles.data && !hasHolders(roles.data) && roles.data.length > 0 && (
        <Alert tone="info" title="Members are not shown.">The server did not say who holds each role, so there is nobody to pick here.</Alert>
      )}
      {locations.error && <Alert tone="warning" title="Your own locations could not be read.">Locations are listed from your own scope. Reload the page to try again.</Alert>}
      <DataTable
        caption="Store members"
        columns={[
          { id: 'user', header: 'User ID', rowHeader: true, cell: (m) => <code className="text-mono">{m.userId}</code> },
          { id: 'roles', header: 'Roles', cell: (m) => m.roles.map((r) => r.name).join(', ') },
        ]}
        rows={members}
        getRowId={(m) => m.userId}
        getRowLabel={(m) => `member ${m.userId}`}
        rowActions={(m) => [{ id: 'locations', label: 'Warehouse locations', icon: 'map-marker-outline', onSelect: () => setIdentityId(m.userId) }]}
        loading={roles.isFetching}
        error={roles.error}
        onRetry={() => roles.refetch()}
        empty={<EmptyState title="No members"><p className="text-muted">Nobody holds a role in this store yet.</p></EmptyState>}
      />
      <p className="field-help">Members are shown by user ID only (TASK-047).</p>
      {identityId && (
        <StaffScopeDrawer key={identityId} storeId={storeId} identityId={identityId} offered={locations.data ?? []} onClose={() => setIdentityId(null)} />
      )}
    </div>
  );
}

/** /warehouse/staff: who may work at which location (TASK-058, backend E12-T01 D2, `store.roles.manage`). */
export function WarehouseStaffPage() {
  return <RequireStore>{(storeId) => <Staff key={storeId} storeId={storeId} />}</RequireStore>;
}

export default WarehouseStaffPage;
