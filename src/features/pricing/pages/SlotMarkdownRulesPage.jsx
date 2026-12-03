import { useState } from 'react';
import { Link } from 'react-router';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { isApiRequestError } from '@common/api/api-error.js';
import { Badge, ConfirmDialog, DataTable, EmptyState, LinkButton, Pagination, useNotify, useUrlFilters } from '@common/components/ui';
import { RequireStore, useStoreSettings } from '@features/storeconfig';
import { AccessNotice } from '../components/AccessNotice.jsx';
import { SlotPricePreview } from '../components/SlotPricePreview.jsx';
import { useDeleteSlotMarkdownRule, useSlotMarkdownRules } from '../hooks/usePricing.js';
import { usePricingAccess } from '../hooks/usePricingAccess.js';
import { Codes, PRICE_LIST_STATUS } from '../utils/pricing-copy.js';
import { KINDS, tierText, WEEKDAYS } from '../utils/slot-markdown-form.js';

const LIMIT = 20;
const kindLabel = (k) => KINDS.find((x) => x.value === k)?.label ?? k;
const daysText = (days) => (days.length === 7 ? 'Every day' : WEEKDAYS.filter(([n]) => days.includes(n)).map(([, l]) => l).join(', '));

function Rules({ storeId }) {
  const { filters, setFilters } = useUrlFilters({ page: '0' });
  const page = Number(filters.page) || 0;
  const rules = useSlotMarkdownRules(storeId, { page, limit: LIMIT });
  const settings = useStoreSettings(storeId);
  const remove = useDeleteSlotMarkdownRule(storeId);
  const { notify } = useNotify();
  const [deleting, setDeleting] = useState(null);
  const precisions = new Map((settings.data?.supportedCurrencies ?? []).map((c) => [c.code, c.precision]));
  const confirmDelete = () => remove.mutate(deleting.id, {
    onSuccess: () => { notify({ tone: 'success', title: 'Rule deleted' }); setDeleting(null); },
    onError: (error) => {
      // A second delete is a 404: the rule is gone either way.
      if (isApiRequestError(error) && error.kind === 'not-found') { notify({ tone: 'info', title: 'Rule already deleted' }); setDeleting(null); } else notify({ tone: 'warning', title: 'Rule not deleted', body: error?.formErrors?.[0] ?? 'Try again.' });
    },
  });
  return (
    <div className="stack">
      <PageActions>
        <LinkButton to="/pricing/slot-overrides" icon="tag-outline">Price overrides</LinkButton>
        <LinkButton to="/pricing/slot-markdown/new" variant="primary" icon="plus">New rule</LinkButton>
      </PageActions>
      <p className="text-muted">Markdown rules lower the price of a booking slot as its start time nears. A price only goes down, never above the base price. A slot price override (a fixed price, or no markdown) wins over a rule.</p>
      <DataTable
        caption="Slot markdown rules"
        columns={[
          { id: 'name', header: 'Rule', rowHeader: true, cell: (r) => <div className="stack stack--tight"><Link to={`/pricing/slot-markdown/${encodeURIComponent(r.id)}`}>{r.name}</Link><p className="text-small text-muted">{r.resourceKinds.map(kindLabel).join(', ')}</p></div> },
          { id: 'status', header: 'Status', cell: (r) => <Badge tone={PRICE_LIST_STATUS[r.status]?.tone ?? 'neutral'}>{PRICE_LIST_STATUS[r.status]?.label ?? r.status}</Badge> },
          { id: 'when', header: 'Slots', cell: (r) => `${daysText(r.weekdays)}, ${r.windowStart?.slice(0, 5)}–${r.windowEnd?.slice(0, 5)}` },
          { id: 'tiers', header: 'Tiers', cell: (r) => <ul className="stack stack--tight">{r.tiers.map((t) => <li key={t.id} className="text-small">{tierText(t)}</li>)}</ul> },
          { id: 'priority', header: 'Priority', align: 'end', cell: (r) => r.priority },
        ]}
        rows={rules.data?.rows ?? []}
        getRowLabel={(r) => `rule ${r.name}`}
        loading={rules.isFetching}
        error={rules.error}
        onRetry={() => rules.refetch()}
        rowActions={(r) => [{ id: 'delete', label: 'Delete', icon: 'delete-outline', onSelect: () => setDeleting(r) }]}
        empty={<EmptyState title="No markdown rules yet" actions={<LinkButton to="/pricing/slot-markdown/new">New rule</LinkButton>}><p className="text-muted">Create a rule to lower slot prices as the start time nears.</p></EmptyState>}
      />
      {rules.data && rules.data.total > 0 && <Pagination label="Rule pages" page={page} limit={LIMIT} total={rules.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />}
      <SlotPricePreview key={settings.data?.defaultCurrencyCode ?? 'loading'} storeId={storeId} defaultCurrency={settings.data?.defaultCurrencyCode ?? ''} precisions={precisions} />
      {deleting && (
        <ConfirmDialog open title={`Delete ${deleting.name}?`} tone="danger" confirmLabel="Delete" pendingLabel="Deleting…" pending={remove.isPending} onConfirm={confirmDelete} onCancel={() => setDeleting(null)}>
          <p>Slots stop being marked down by this rule. Carts that already locked a price keep it. To pause a rule instead, set it to draft.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}

function Gate({ storeId }) {
  const access = usePricingAccess();
  if (!access.canManagePriceLists) return <AccessNotice what="Slot markdown rules" code={Codes.PRICING_MANAGE} platformCode={Codes.PLATFORM_PRICING_MANAGE} isMarketStall={access.isMarketStall} hasCode={access.hasPricingCode} />;
  return <Rules storeId={storeId} />;
}

/** /pricing/slot-markdown: the store's slot markdown rules and a price preview (TASK-028, backend E05-T09, ADR-046). */
export function SlotMarkdownRulesPage() {
  return <RequireStore>{(storeId) => <Gate key={storeId} storeId={storeId} />}</RequireStore>;
}
