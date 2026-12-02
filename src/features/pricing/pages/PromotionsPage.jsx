import { Link } from 'react-router';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { Badge, Button, DataTable, DateText, EmptyState, FilterBar, LinkButton, Pagination, SearchInput, Select, StatusBadge, useUrlFilters } from '@common/components/ui';
import { RequireStore } from '@features/storeconfig';
import { AccessNotice } from '../components/AccessNotice.jsx';
import { usePricingAccess } from '../hooks/usePricingAccess.js';
import { useCampaigns, usePromotions } from '../hooks/usePricing.js';
import { MAX_PAGE } from '../api/pricing-api.js';
import { Codes, PROMOTION_STATUS } from '../utils/pricing-copy.js';
import { PROMOTION_STATUS_OPTIONS } from '../utils/promotion-form.js';

const LIMIT = 20;
const DEFAULTS = { status: '', campaignId: '', code: '', page: '0' };

function PromotionTable({ storeId }) {
  const { filters, setFilters, reset } = useUrlFilters(DEFAULTS);
  const page = Number(filters.page) || 0;
  const promotions = usePromotions(storeId, { status: filters.status, campaignId: filters.campaignId, code: filters.code, page, limit: LIMIT });
  const campaigns = useCampaigns(storeId, { page: 0, limit: MAX_PAGE });
  const campaignRows = campaigns.data?.rows ?? [];
  const campaignName = (id) => campaignRows.find((c) => c.id === id)?.name ?? id;
  const active = [
    filters.code && { key: 'code', label: `Code: ${filters.code}`, onRemove: () => setFilters({ code: '' }) },
    filters.status && { key: 'status', label: `Status: ${PROMOTION_STATUS[filters.status]?.label ?? filters.status}`, onRemove: () => setFilters({ status: '' }) },
    filters.campaignId && { key: 'campaignId', label: `Campaign: ${campaignName(filters.campaignId)}`, onRemove: () => setFilters({ campaignId: '' }) },
  ].filter(Boolean);

  return (
    <div className="stack">
      <PageActions>
        <LinkButton to="/pricing/promotions/new" variant="primary" icon="plus">New promotion</LinkButton>
      </PageActions>
      <p className="text-muted">Promotions are shared by every store. Codes act as coupons, so only people with the promotion permission see them. To switch one off, set it to inactive.</p>
      <FilterBar label="Promotion filters" active={active} onClearAll={reset}>
        <SearchInput label="Code" placeholder="Exact code" value={filters.code} onChange={(text) => setFilters({ code: text.slice(0, 255) }, { replace: true })} />
        <Select label="Status" value={filters.status} onChange={(e) => setFilters({ status: e.target.value })} options={[{ value: '', label: 'Any status' }, ...PROMOTION_STATUS_OPTIONS]} />
        <Select label="Campaign" value={filters.campaignId} onChange={(e) => setFilters({ campaignId: e.target.value })} options={[{ value: '', label: 'Any campaign' }, ...campaignRows.map((c) => ({ value: c.id, label: c.name }))]} />
      </FilterBar>
      <DataTable
        caption="Promotions (shared by every store)"
        columns={[
          { id: 'code', header: 'Code', rowHeader: true, cell: (p) => <Link to={`/pricing/promotions/${encodeURIComponent(p.id)}`}>{p.code}</Link> },
          { id: 'status', header: 'Status', cell: (p) => <StatusBadge status={p.status} map={PROMOTION_STATUS} /> },
          { id: 'kind', header: 'Kind', cell: (p) => <span>{p.type === 'standard' ? 'Standard' : p.type}{p.automatic && <> <Badge tone="info">Automatic</Badge></>}</span> },
          { id: 'campaign', header: 'Campaign', cell: (p) => (p.campaignId ? <Link to={`/pricing/campaigns/${encodeURIComponent(p.campaignId)}`}>{campaignName(p.campaignId)}</Link> : <span className="text-muted">None</span>) },
          { id: 'used', header: 'Used', align: 'end', cell: (p) => (p.usageLimit == null ? `${p.used}` : `${p.used} of ${p.usageLimit}`) },
          { id: 'updated', header: 'Updated', cell: (p) => <DateText value={p.updatedAt} /> },
        ]}
        rows={promotions.data?.rows ?? []}
        getRowLabel={(p) => `promotion ${p.code}`}
        loading={promotions.isFetching}
        error={promotions.error}
        onRetry={() => promotions.refetch()}
        empty={
          <EmptyState title={active.length ? 'No promotions match these filters' : 'No promotions yet'} actions={active.length ? <Button onClick={reset}>Clear filters</Button> : <LinkButton to="/pricing/promotions/new">New promotion</LinkButton>}>
            <p className="text-muted">{active.length ? 'Clear the filters to see every promotion.' : 'Create a promotion with a discount and, if needed, eligibility rules.'}</p>
          </EmptyState>
        }
      />
      {promotions.data && promotions.data.total > 0 && <Pagination label="Promotion pages" page={page} limit={LIMIT} total={promotions.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />}
    </div>
  );
}

function Gate({ storeId }) {
  const access = usePricingAccess();
  if (!access.canManagePromotions) {
    return <AccessNotice what="Promotions" code={Codes.PROMOTION_MANAGE} platformCode={Codes.PLATFORM_PROMOTION_MANAGE} isMarketStall={access.isMarketStall} hasCode={access.hasPromotionCode} />;
  }
  return <PromotionTable storeId={storeId} />;
}

/** /pricing/promotions: the shared promotions (TASK-008 slice 2, backend E05-T11). Needs promotion.manage. */
export function PromotionsPage() {
  return <RequireStore>{(storeId) => <Gate key={storeId} storeId={storeId} />}</RequireStore>;
}

export default PromotionsPage;
