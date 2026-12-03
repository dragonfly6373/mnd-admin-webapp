import { Link } from 'react-router';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { Alert, DataTable, DateText, EmptyState, FilterBar, LinkButton, Pagination, TextInput, useUrlFilters } from '@common/components/ui';
import { RolesNotice } from '../components/RolesNotice.jsx';
import { useCanGrantRoles, useIamRoutesLive, useRoleAudit } from '../hooks/usePlatformRoles.js';
import { AUDIT_ACTION, ROLES_LIST, rolePath } from '../utils/role-copy.js';

const LIMIT = 50;

function AuditTable() {
  const { filters, setFilters, reset, isDefault } = useUrlFilters({ page: '0', roleId: '', userId: '' });
  const page = Number(filters.page) || 0;
  const params = { page, limit: LIMIT, roleId: filters.roleId.trim(), userId: filters.userId.trim() };
  const audit = useRoleAudit(params, true);
  const active = [
    filters.roleId && { key: 'roleId', label: `Role ID: ${filters.roleId}`, onRemove: () => setFilters({ roleId: '', page: '0' }) },
    filters.userId && { key: 'userId', label: `User ID: ${filters.userId}`, onRemove: () => setFilters({ userId: '', page: '0' }) },
  ].filter(Boolean);
  return (
    <div className="stack">
      <PageActions>
        <LinkButton to={ROLES_LIST}>Back to roles</LinkButton>
      </PageActions>
      <Alert tone="info" title="History starts at the IAM release.">Earlier changes, template syncs and the first grant are not listed. People are shown by ID only.</Alert>
      <FilterBar label="Audit filters" active={active} onClearAll={isDefault ? undefined : reset}>
        <TextInput label="Role ID" value={filters.roleId} onChange={(e) => setFilters({ roleId: e.target.value, page: '0' }, { replace: true })} />
        <TextInput label="User ID" value={filters.userId} onChange={(e) => setFilters({ userId: e.target.value, page: '0' }, { replace: true })} />
      </FilterBar>
      <DataTable
        caption="Role permission audit"
        columns={[
          { id: 'at', header: 'When', rowHeader: true, cell: (r) => <DateText value={r.at} /> },
          { id: 'action', header: 'Change', cell: (r) => AUDIT_ACTION[r.action] ?? r.action },
          { id: 'role', header: 'Role', cell: (r) => <Link to={rolePath(r.roleId)}>{r.roleCode}</Link> },
          { id: 'subject', header: 'Subject', cell: (r) => (r.permission ? <code className="text-mono">{r.permission}</code> : r.userId ? <code className="text-mono">{r.userId}</code> : <span className="text-muted">-</span>) },
          { id: 'actor', header: 'By', cell: (r) => <code className="text-mono">{r.actorUserId}</code> },
        ]}
        rows={(audit.data?.rows ?? []).map((r, i) => ({ ...r, key: `${page}-${i}` }))}
        getRowId={(r) => r.key}
        getRowLabel={(r) => `${AUDIT_ACTION[r.action] ?? r.action} on ${r.roleCode}`}
        loading={audit.isFetching}
        error={audit.error}
        onRetry={() => audit.refetch()}
        empty={<EmptyState title="No changes recorded"><p className="text-muted">{isDefault ? 'Nothing has changed since the audit started.' : 'Change or clear a filter to see more.'}</p></EmptyState>}
      />
      {audit.data && audit.data.total > 0 && <Pagination label="Audit pages" page={page} limit={LIMIT} total={audit.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />}
    </div>
  );
}

/** /system/roles/audit: permission and assignment history (TASK-032 slice c; mnd-iam-api only, behind VITE_IAM_ROUTES_LIVE). */
export function PlatformRoleAuditPage() {
  const can = useCanGrantRoles();
  const live = useIamRoutesLive();
  if (!can) return <RolesNotice />;
  if (!live) {
    return (
      <EmptyState title="Audit is not available yet" actions={<LinkButton to={ROLES_LIST}>Back to roles</LinkButton>}>
        <p className="text-muted">The role audit is served by the identity service and is not switched on for this deployment.</p>
      </EmptyState>
    );
  }
  return <AuditTable />;
}

export default PlatformRoleAuditPage;
