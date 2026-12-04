import { useState } from 'react';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { Alert, Badge, Button, DataTable, DateText, EmptyState } from '@common/components/ui';
import { LoadingState } from '@common/components/feedback/LoadingState.jsx';
import { AccessDeniedPage, useAccess } from '@features/iam';
import { KeyChannelsDialog, NewKeyDialog, RevokeKeyDialog, TokenDialog } from '../components/ApiKeyDialogs.jsx';
import { RequireStore } from '../components/RequireStore.jsx';
import { useCurrentStore } from '../hooks/store-context.js';
import { useApiKeys } from '../hooks/useApiKeys.js';
import { useSalesChannels } from '../hooks/useStoreSettings.js';
import { isRevoked } from '../utils/api-key-form.js';

export const STORE_CODE = 'store.api_keys.manage';
export const PLATFORM_CODE = 'platform.api_keys.manage';
const none = <span className="text-muted">None</span>;

function Keys({ storeId }) {
  const { permissions, isMarketStall, kindPending } = useCurrentStore();
  const { grants } = useAccess();
  // The store code does not count in a market stall (backend E02-T19 OD3); the platform code does. No request without a code.
  const storeCode = permissions.includes(STORE_CODE);
  const allowed = (storeCode && !kindPending && !isMarketStall) || grants.platform.has(PLATFORM_CODE);
  const keys = useApiKeys(storeId, { enabled: allowed });
  const channels = useSalesChannels(storeId);
  const [dialog, setDialog] = useState(null); // { kind: 'new' | 'channels' | 'revoke', id? }
  const [created, setCreated] = useState(null);
  const channelRows = channels.data ?? [];
  const rows = keys.data ?? [];
  const nameOf = (id) => channelRows.find((c) => c.id === id)?.name ?? id;

  if (kindPending && !grants.platform.has(PLATFORM_CODE)) return <LoadingState label="Loading API keys…" />;
  if (isMarketStall && storeCode && !grants.platform.has(PLATFORM_CODE)) {
    return <Alert tone="info" title="Not available for a market stall.">API keys are shared by the storefronts of the whole market, so a stall cannot manage them with its own permissions. The platform team manages them.</Alert>;
  }
  if (!allowed || keys.error?.kind === 'forbidden') return <AccessDeniedPage />;
  const target = dialog?.id ? rows.find((k) => k.id === dialog.id) : null;

  return (
    <div className="stack">
      <PageActions>
        <Button variant="primary" icon="plus" onClick={() => setDialog({ kind: 'new' })}>New key</Button>
      </PageActions>
      <p className="text-muted">Publishable keys identify the storefronts that read this store's catalog. They are not secrets, but a revoked key stops working. Secret keys are never managed here.</p>
      <DataTable
        caption="Publishable API keys"
        columns={[
          { id: 'title', header: 'Title', rowHeader: true, cell: (k) => k.title },
          { id: 'key', header: 'Key', cell: (k) => <code className="text-mono">{k.redacted}</code> },
          { id: 'channels', header: 'Sales channels', cell: (k) => (k.salesChannelIds.length ? k.salesChannelIds.map(nameOf).join(', ') : none) },
          { id: 'status', header: 'Status', cell: (k) => (isRevoked(k) ? <Badge tone="neutral">Revoked</Badge> : <Badge tone="success">Active</Badge>) },
          { id: 'used', header: 'Last used', cell: (k) => (k.lastUsedAt ? <DateText value={k.lastUsedAt} dateStyle="medium" timeStyle="short" /> : <span className="text-muted">Never</span>) },
          { id: 'created', header: 'Created', cell: (k) => (k.createdAt ? <DateText value={k.createdAt} dateStyle="medium" timeStyle="short" /> : none) },
          { id: 'by', header: 'Created by', cell: (k) => (k.createdBy ? <code className="text-mono">{k.createdBy}</code> : none) },
        ]}
        rows={rows}
        getRowLabel={(k) => `key ${k.title}`}
        rowActions={(k) => [
          { id: 'channels', label: 'Change channels', icon: 'pencil-outline', onSelect: () => setDialog({ kind: 'channels', id: k.id }) },
          ...(isRevoked(k) ? [] : [{ id: 'revoke', label: 'Revoke', icon: 'delete-outline', onSelect: () => setDialog({ kind: 'revoke', id: k.id }) }]),
        ]}
        loading={keys.isFetching}
        error={keys.error}
        onRetry={() => keys.refetch()}
        empty={<EmptyState title="No publishable keys"><p className="text-muted">Make a key for each storefront that reads this store.</p></EmptyState>}
      />
      {dialog?.kind === 'new' && <NewKeyDialog storeId={storeId} channels={channelRows} onClose={() => setDialog(null)} onCreated={(k) => { setDialog(null); setCreated(k); }} />}
      {dialog?.kind === 'channels' && target && <KeyChannelsDialog key={target.id} storeId={storeId} apiKey={target} channels={channelRows} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'revoke' && target && <RevokeKeyDialog key={target.id} storeId={storeId} apiKey={target} channels={channelRows} onClose={() => setDialog(null)} />}
      {created && <TokenDialog created={created} onClose={() => setCreated(null)} />}
    </div>
  );
}

/** /settings/api-keys: publishable keys of the current store (TASK-043, backend E02-T19). */
export function ApiKeysPage() {
  return <RequireStore>{(storeId) => <Keys key={storeId} storeId={storeId} />}</RequireStore>;
}

export default ApiKeysPage;
