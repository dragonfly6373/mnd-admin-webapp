import { Link } from 'react-router';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { Badge, DataTable, DateText, EmptyState, LinkButton, Pagination, useUrlFilters } from '@common/components/ui';
import { formatMoney } from '@common/utils/format.js';
import { RequireStore } from '@features/storeconfig';
import { AccessNotice } from '../components/AccessNotice.jsx';
import { usePricingAccess } from '../hooks/usePricingAccess.js';
import { useCampaigns } from '../hooks/usePricing.js';
import { Codes } from '../utils/pricing-copy.js';
import { BUDGET_TYPES, STANDARD } from '../utils/campaign-form.js';

const LIMIT = 20;

const budgetText = (b) => {
  if (!b) return <span className="text-muted">No budget</span>;
  const label = BUDGET_TYPES.find((t) => t.value === b.type)?.label ?? b.type;
  const money = (v) => (b.currencyCode ? formatMoney(v, b.currencyCode) : String(v));
  return `${label}: ${money(b.used)} of ${b.limit == null ? 'no cap' : money(b.limit)}`;
};

function CampaignTable({ storeId }) {
  const { filters, setFilters } = useUrlFilters({ page: '0' });
  const page = Number(filters.page) || 0;
  const campaigns = useCampaigns(storeId, { page, limit: LIMIT });
  return (
    <div className="stack">
      <PageActions>
        <LinkButton to="/pricing/campaigns/new" variant="primary" icon="plus">New campaign</LinkButton>
      </PageActions>
      <p className="text-muted">Campaigns group promotions and can carry one budget. They are shared by every store.</p>
      <DataTable
        caption="Campaigns (shared by every store)"
        columns={[
          { id: 'name', header: 'Campaign', rowHeader: true, cell: (c) => <div className="stack stack--tight"><Link to={`/pricing/campaigns/${encodeURIComponent(c.id)}`}>{c.name}</Link><p className="text-small text-muted text-mono">{c.campaignIdentifier}</p></div> },
          { id: 'type', header: 'Kind', cell: (c) => (c.campaignType === STANDARD ? 'Standard' : <Badge tone="neutral">Wallet bonus (read only)</Badge>) },
          { id: 'window', header: 'Window', cell: (c) => (c.startsAt || c.endsAt ? <span>{c.startsAt ? <DateText value={c.startsAt} /> : 'Any time'} – {c.endsAt ? <DateText value={c.endsAt} /> : 'no end'}</span> : <span className="text-muted">Always</span>) },
          { id: 'budget', header: 'Budget', cell: (c) => budgetText(c.budget) },
        ]}
        rows={campaigns.data?.rows ?? []}
        getRowLabel={(c) => `campaign ${c.name}`}
        loading={campaigns.isFetching}
        error={campaigns.error}
        onRetry={() => campaigns.refetch()}
        empty={
          <EmptyState title="No campaigns yet" actions={<LinkButton to="/pricing/campaigns/new">New campaign</LinkButton>}>
            <p className="text-muted">Create a campaign to group promotions and cap what they give away.</p>
          </EmptyState>
        }
      />
      {campaigns.data && campaigns.data.total > 0 && <Pagination label="Campaign pages" page={page} limit={LIMIT} total={campaigns.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />}
    </div>
  );
}

function Gate({ storeId }) {
  const access = usePricingAccess();
  if (!access.canManagePromotions) {
    return <AccessNotice what="Campaigns" code={Codes.PROMOTION_MANAGE} platformCode={Codes.PLATFORM_PROMOTION_MANAGE} isMarketStall={access.isMarketStall} hasCode={access.hasPromotionCode} />;
  }
  return <CampaignTable storeId={storeId} />;
}

/** /pricing/campaigns: the shared campaigns with their budgets (TASK-008 slice 2, backend E05-T11). Needs promotion.manage. */
export function CampaignsPage() {
  return <RequireStore>{(storeId) => <Gate key={storeId} storeId={storeId} />}</RequireStore>;
}

export default CampaignsPage;
