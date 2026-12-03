import { useState } from 'react';
import { Link } from 'react-router';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { isApiRequestError } from '@common/api/api-error.js';
import { Badge, ConfirmDialog, DataTable, EmptyState, LinkButton, Pagination, useNotify, useUrlFilters } from '@common/components/ui';
import { RequireStore } from '@features/storeconfig';
import { AccessNotice } from '../components/AccessNotice.jsx';
import { useDeleteSlotPriceOverride, useSlotPriceOverrides } from '../hooks/usePricing.js';
import { usePricingAccess } from '../hooks/usePricingAccess.js';
import { Codes, PRICE_LIST_STATUS } from '../utils/pricing-copy.js';
import { KINDS } from '../utils/slot-markdown-form.js';
import { overrideSummary } from '../utils/slot-override-form.js';

const LIMIT = 20;
const kindsText = (kinds) => (kinds?.length ? kinds.map((k) => KINDS.find((x) => x.value === k)?.label ?? k).join(', ') : 'All kinds');
const datesText = (o) => (o.slotDateFrom === o.slotDateTo ? o.slotDateFrom : `${o.slotDateFrom} to ${o.slotDateTo}`);
const windowText = (o) => (o.windowStart ? ` ${o.windowStart.slice(0, 5)}–${o.windowEnd?.slice(0, 5)}` : '');

function Overrides({ storeId }) {
  const { filters, setFilters } = useUrlFilters({ page: '0' });
  const page = Number(filters.page) || 0;
  const overrides = useSlotPriceOverrides(storeId, { page, limit: LIMIT });
  const remove = useDeleteSlotPriceOverride(storeId);
  const { notify } = useNotify();
  const [deleting, setDeleting] = useState(null);
  const confirmDelete = () => remove.mutate(deleting.id, {
    onSuccess: () => { notify({ tone: 'success', title: 'Override deleted' }); setDeleting(null); },
    onError: (error) => {
      // A second delete is a 404: the override is gone either way.
      if (isApiRequestError(error) && error.kind === 'not-found') { notify({ tone: 'info', title: 'Override already deleted' }); setDeleting(null); } else notify({ tone: 'warning', title: 'Override not deleted', body: error?.formErrors?.[0] ?? 'Try again.' });
    },
  });
  return (
    <div className="stack">
      <PageActions>
        <LinkButton to="/pricing/slot-markdown" icon="arrow-left">Markdown rules</LinkButton>
        <LinkButton to="/pricing/slot-overrides/new" variant="primary" icon="plus">New override</LinkButton>
      </PageActions>
      <p className="text-muted">An override sets a fixed price, or turns the markdown off, for slots on certain dates. It wins over any markdown rule.</p>
      <DataTable
        caption="Slot price overrides"
        columns={[
          { id: 'dates', header: 'Slot dates', rowHeader: true, cell: (o) => <div className="stack stack--tight"><Link to={`/pricing/slot-overrides/${encodeURIComponent(o.id)}`}>{datesText(o)}{windowText(o)}</Link><p className="text-small text-muted">{kindsText(o.resourceKinds)}{o.resourceIds?.length ? `, ${o.resourceIds.length} resource${o.resourceIds.length === 1 ? '' : 's'}` : ''}</p></div> },
          { id: 'price', header: 'Price', cell: overrideSummary },
          { id: 'reason', header: 'Reason', cell: (o) => o.reason ?? <span className="text-muted">None</span> },
          { id: 'status', header: 'Status', cell: (o) => <Badge tone={PRICE_LIST_STATUS[o.status]?.tone ?? 'neutral'}>{PRICE_LIST_STATUS[o.status]?.label ?? o.status}</Badge> },
          { id: 'priority', header: 'Priority', align: 'end', cell: (o) => o.priority },
        ]}
        rows={overrides.data?.rows ?? []}
        getRowLabel={(o) => `override ${datesText(o)}`}
        loading={overrides.isFetching}
        error={overrides.error}
        onRetry={() => overrides.refetch()}
        rowActions={(o) => [{ id: 'delete', label: 'Delete', icon: 'delete-outline', onSelect: () => setDeleting(o) }]}
        empty={<EmptyState title="No price overrides yet" actions={<LinkButton to="/pricing/slot-overrides/new">New override</LinkButton>}><p className="text-muted">Add one to fix the price of a holiday, or to keep a date at the base price.</p></EmptyState>}
      />
      {overrides.data && overrides.data.total > 0 && <Pagination label="Override pages" page={page} limit={LIMIT} total={overrides.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />}
      {deleting && (
        <ConfirmDialog open title={`Delete the override for ${datesText(deleting)}?`} tone="danger" confirmLabel="Delete" pendingLabel="Deleting…" pending={remove.isPending} onConfirm={confirmDelete} onCancel={() => setDeleting(null)}>
          <p>Those slots go back to the markdown rules or the base price. Carts that already locked a price keep it. To pause an override instead, set it to draft.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}

function Gate({ storeId }) {
  const access = usePricingAccess();
  if (!access.canManagePriceLists) return <AccessNotice what="Slot price overrides" code={Codes.PRICING_MANAGE} platformCode={Codes.PLATFORM_PRICING_MANAGE} isMarketStall={access.isMarketStall} hasCode={access.hasPricingCode} />;
  return <Overrides storeId={storeId} />;
}

/** /pricing/slot-overrides: the store's slot price overrides (TASK-028 slice 2, backend E05-T09, ADR-046 D6). */
export function SlotPriceOverridesPage() {
  return <RequireStore>{(storeId) => <Gate key={storeId} storeId={storeId} />}</RequireStore>;
}
