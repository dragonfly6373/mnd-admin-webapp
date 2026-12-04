import { useState } from 'react';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { Alert, Badge, Button, DataTable, EmptyState } from '@common/components/ui';
import { useAccess } from '@features/iam';
import { ChannelRegionDialog, REGION_LINK_EXPLAINED } from '../components/ChannelRegionDialog.jsx';
import { ChannelDrawer } from '../components/ChannelDrawer.jsx';
import { RequireStore } from '../components/RequireStore.jsx';
import { useCurrentStore } from '../hooks/store-context.js';
import { useRegions, useSalesChannels, useStockLocationList, useStockLocationNames, useStoreSettings } from '../hooks/useStoreSettings.js';

const STORE_MANAGE = 'store.sales_channels.manage';
const PLATFORM_MANAGE = 'platform.sales_channels.manage';
const INVENTORY_READ = 'inventory.read';

function ChannelList({ storeId }) {
  const { permissions, isMarketStall, kindPending } = useCurrentStore();
  const { grants } = useAccess();
  // Channel writes: the store code in this store, or the platform code (backend E03-T11 OD6). A market stall's store
  // code does not count, its platform code does (backend E03-T12 OD5, TASK-026).
  const storeCode = permissions.includes(STORE_MANAGE);
  const stallRefused = isMarketStall && storeCode;
  // The store kind decides whether the store code counts: it does not until the kind is known (`kindPending`).
  const canManage = (storeCode && !kindPending && !isMarketStall) || grants.platform.has(PLATFORM_MANAGE);
  const canReadLocations = permissions.includes(INVENTORY_READ);

  const channels = useSalesChannels(storeId);
  const settings = useStoreSettings(storeId);
  const locationList = useStockLocationList(storeId, { enabled: canManage && canReadLocations });
  const rows = channels.data ?? [];
  const linkedIds = [...new Set(rows.flatMap((c) => c.stockLocationIds))];
  const names = useStockLocationNames(storeId, linkedIds, { enabled: canReadLocations });
  const regions = useRegions();
  const regionRows = regions.data ?? [];
  const regionLabel = (id) => regionRows.find((r) => r.regionId === id)?.name ?? id;
  const [regionFor, setRegionFor] = useState(null); // id of the channel whose region is being set
  const [editing, setEditing] = useState(null); // { id } of a channel, or { id: null } for a new one

  const defaultChannelId = settings.data?.defaultSalesChannelId;
  const editingChannel = editing?.id ? rows.find((c) => c.id === editing.id) : null;
  // Choices: the first page of locations when readable, plus every location some channel already uses.
  const listed = (locationList.data?.rows ?? []).map((l) => ({ id: l.id, label: l.name }));
  const locationChoices = [...listed, ...linkedIds.filter((id) => !listed.some((l) => l.id === id)).map((id) => ({ id, label: names.get(id) }))];
  // Typing IDs is the fallback when the list is unreadable or longer than one page.
  const allowTypedIds = !locationList.data || locationList.data.total > locationList.data.rows.length;

  return (
    <div className="stack">
      {canManage && (
        <PageActions>
          <Button variant="primary" icon="plus" onClick={() => setEditing({ id: null })}>New sales channel</Button>
        </PageActions>
      )}
      {!canManage && (
        <Alert tone="info" title="View only.">
          {stallRefused
            ? 'This store is a market stall. Sales channels are shared by every store, so a stall cannot create or change them with its own permissions. The platform team manages them.'
            : 'Creating and editing sales channels needs the sales channel permission. Store owners have it.'}
        </Alert>
      )}
      <p className="text-muted">{REGION_LINK_EXPLAINED}</p>
      <DataTable
        caption="Sales channels (shared by every store)"
        columns={[
          {
            id: 'name',
            header: 'Channel',
            rowHeader: true,
            cell: (c) => (
              <div className="stack stack--tight">
                <span className="inline">
                  <strong>{c.name}</strong>
                  {c.id === defaultChannelId && <Badge tone="info">Store default</Badge>}
                </span>
                {c.description && <span className="text-small text-muted">{c.description}</span>}
              </div>
            ),
          },
          { id: 'id', header: 'ID', cell: (c) => <code className="text-mono">{c.id}</code> },
          { id: 'status', header: 'Status', cell: (c) => (c.disabled ? <Badge tone="warning">Disabled</Badge> : <Badge tone="success">Enabled</Badge>) },
          {
            id: 'region',
            header: 'Region',
            cell: (c) => (c.regionId ? regionLabel(c.regionId) : <Badge tone="warning">Not linked</Badge>),
          },
          {
            id: 'locations',
            header: 'Stock locations',
            cell: (c) => (c.stockLocationIds.length ? c.stockLocationIds.map((id) => names.get(id)).join(', ') : <span className="text-muted">None</span>),
          },
        ]}
        rows={rows}
        getRowLabel={(c) => `sales channel ${c.name}`}
        loading={channels.isPending}
        error={channels.error}
        onRetry={() => channels.refetch()}
        rowActions={canManage ? (c) => [
          { id: 'edit', label: 'Edit', icon: 'pencil-outline', onSelect: () => setEditing({ id: c.id }) },
          { id: 'region', label: 'Set region', icon: 'earth', onSelect: () => setRegionFor(c.id) },
        ] : undefined}
        empty={
          <EmptyState title="No sales channels yet" actions={canManage ? <Button onClick={() => setEditing({ id: null })}>New sales channel</Button> : null}>
            <p className="text-muted">A store needs a default sales channel before checkout can start.</p>
          </EmptyState>
        }
      />
      {regionFor && rows.some((c) => c.id === regionFor) && (
        <ChannelRegionDialog key={regionFor} storeId={storeId} channel={rows.find((c) => c.id === regionFor)} regions={regionRows} onClose={() => setRegionFor(null)} />
      )}
      {editing && (editing.id === null || editingChannel) && (
        <ChannelDrawer
          key={editing.id ?? 'new'}
          storeId={storeId}
          channel={editingChannel}
          locationChoices={locationChoices}
          allowTypedIds={allowTypedIds}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

/** /settings/sales-channels: the shared sales channels (TASK-009, backend E03-T11). */
export function SalesChannelsPage() {
  return <RequireStore>{(storeId) => <ChannelList key={storeId} storeId={storeId} />}</RequireStore>;
}

export default SalesChannelsPage;
