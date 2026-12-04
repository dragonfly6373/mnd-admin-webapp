import { useState } from 'react';
import { Alert, Badge, Button, DataTable, Drawer, ErrorState, MoneyText, Select } from '@common/components/ui';
import { ErrorKind } from '@common/api/api-error.js';
import { useCurrentStore, useRegions, useSalesChannels, useStockLocationNames } from '@features/storeconfig';
import { useVariantDiagnostics } from '../hooks/useCatalog.js';
import { checkLabel, headline, reasonLabel, skippedNote, statusOf } from '../utils/diagnostics-copy.js';

const same = (a, b) => a && b && a.channelId === b.channelId && a.regionId === b.regionId;

function Result({ storeId, result }) {
  const { permissions } = useCurrentStore();
  const canReadLocations = permissions.includes('inventory.read');
  const names = useStockLocationNames(storeId, result.stock.map((s) => s.locationId), { enabled: canReadLocations });
  const top = headline(result);
  const note = skippedNote(result);
  return (
    <div className="stack">
      <Alert tone={top.tone === 'danger' ? 'danger' : top.tone} title={top.title}>{top.body}</Alert>
      {note && <p className="text-muted">{note}</p>}
      <DataTable
        caption="Sellability checks"
        columns={[
          { id: 'check', header: 'Check', rowHeader: true, cell: (c) => checkLabel(c.code) },
          { id: 'status', header: 'Result', cell: (c) => <Badge tone={statusOf(c.status).tone}>{statusOf(c.status).label}</Badge> },
          { id: 'reason', header: 'Why', cell: (c) => reasonLabel(c.reason) ?? <span className="text-muted">None</span> },
        ]}
        rows={result.checks}
        getRowId={(c) => c.code}
        getRowLabel={(c) => `check ${checkLabel(c.code)}`}
      />
      {result.channelId && (
        <DataTable
          caption="Stock at the channel’s locations"
          columns={[
            { id: 'location', header: 'Location', rowHeader: true, cell: (s) => names.get(s.locationId) ?? s.locationId },
            { id: 'tracked', header: 'Tracked', cell: (s) => (s.inventoryManaged ? 'Yes' : 'No') },
            { id: 'backorder', header: 'Backorders', cell: (s) => (s.backorderAllowed ? 'Allowed' : 'Not allowed') },
            { id: 'available', header: 'Available', align: 'end', cell: (s) => String(s.availableQuantity) },
          ]}
          rows={result.stock}
          getRowId={(s) => s.locationId}
          getRowLabel={(s) => `stock at ${s.locationId}`}
          empty={<p className="text-muted">The channel has no stock locations.</p>}
        />
      )}
      {result.regionId && (
        <p>
          <strong>Price in the region: </strong>
          {result.price ? <MoneyText amount={result.price.amount} currency={result.price.currencyCode} /> : <span className="text-muted">No price applies.</span>}
        </p>
      )}
    </div>
  );
}

/**
 * "Check sellability" for one variant (TASK-045, store E04-T11, `catalog.read`): pick a sales channel and a region (both
 * optional), then run. The request is sent on the button only, never on opening; read only.
 */
export function VariantDiagnosticsDrawer({ storeId, product, variant, onClose }) {
  const channels = useSalesChannels(storeId);
  const regions = useRegions();
  const [channelId, setChannelId] = useState('');
  const [regionId, setRegionId] = useState('');
  const [request, setRequest] = useState(null);
  const diagnostics = useVariantDiagnostics(storeId, product.id, variant.id, request);
  const run = () => {
    const next = { channelId, regionId };
    if (same(request, next)) diagnostics.refetch();
    else setRequest(next);
  };
  const failure = diagnostics.error;
  return (
    <Drawer open title={`Sellability of ${variant.title}`} onClose={onClose}>
      <div className="stack">
        <p className="text-muted">Runs every check a shopper’s purchase would meet and shows all results, not just the first failure. Nothing is changed.</p>
        <Select
          label="Sales channel"
          value={channelId}
          onChange={(e) => setChannelId(e.target.value)}
          options={[{ value: '', label: 'No channel' }, ...(channels.data ?? []).map((c) => ({ value: c.id, label: c.disabled ? `${c.name} (disabled)` : c.name }))]}
        />
        <Select
          label="Region"
          value={regionId}
          onChange={(e) => setRegionId(e.target.value)}
          options={[{ value: '', label: 'No region' }, ...(regions.data ?? []).map((r) => ({ value: r.regionId, label: `${r.name} (${r.currencyCode})` }))]}
        />
        <div className="inline">
          <Button variant="primary" icon="check-circle-outline" onClick={run} pending={diagnostics.isFetching} pendingLabel="Checking…">Check sellability</Button>
        </div>
        {failure?.kind === ErrorKind.FORBIDDEN && <Alert tone="danger" title="Not allowed">Checking a variant needs the catalog read permission in this store.</Alert>}
        {failure?.kind === ErrorKind.NOT_FOUND && <Alert tone="warning" title="Not found">The variant, or the product, is no longer here, or the product belongs to another store.</Alert>}
        {failure && failure.kind !== ErrorKind.FORBIDDEN && failure.kind !== ErrorKind.NOT_FOUND && <ErrorState error={failure} onRetry={run} />}
        {diagnostics.data && !failure && <Result storeId={storeId} result={diagnostics.data} />}
      </div>
    </Drawer>
  );
}
