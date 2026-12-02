import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';
import { usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { EmptyState, ErrorState, LinkButton, LoadingState, UnsavedChangesPrompt, useUnsavedChanges } from '@common/components/ui';
import { RequireStore, useStoreSettings } from '@features/storeconfig';
import { AccessNotice } from '../components/AccessNotice.jsx';
import { BudgetForm } from '../components/BudgetForm.jsx';
import { CampaignForm } from '../components/CampaignForm.jsx';
import { usePricingAccess } from '../hooks/usePricingAccess.js';
import { useCampaign } from '../hooks/usePricing.js';
import { Codes } from '../utils/pricing-copy.js';
import { isStaffWritable } from '../utils/campaign-form.js';

const NO_PRECISIONS = new Map();

function Editor({ storeId, id }) {
  const navigate = useNavigate();
  const creating = !id;
  const campaign = useCampaign(storeId, id, { enabled: !creating });
  const settings = useStoreSettings(storeId);
  const [dirty, setDirty] = useState(false);
  const [createdId, setCreatedId] = useState(null);
  const onDirtyChange = useCallback((value) => setDirty(value), []);
  const blocker = useUnsavedChanges(dirty && !createdId);
  useEffect(() => {
    if (createdId) navigate(`/pricing/campaigns/${encodeURIComponent(createdId)}`, { replace: true });
  }, [createdId, navigate]);
  usePageTitle(creating ? 'New campaign' : (campaign.data?.name ?? 'Campaign'));

  const currencies = settings.data?.supportedCurrencies ?? [];
  const precisions = useMemo(() => (settings.data ? new Map(settings.data.supportedCurrencies.map((c) => [c.code, c.precision])) : NO_PRECISIONS), [settings.data]);

  let body;
  if (creating) {
    body = <CampaignForm storeId={storeId} saved={null} onDirtyChange={onDirtyChange} onSaved={(detail) => setCreatedId(detail.id)} />;
  } else if (campaign.isPending || settings.isPending) {
    body = <LoadingState label="Loading campaign…" />;
  } else if (campaign.isError) {
    body = isApiRequestError(campaign.error) && campaign.error.kind === ErrorKind.NOT_FOUND ? (
      <EmptyState title="Campaign not found" actions={<LinkButton to="/pricing/campaigns">Back to campaigns</LinkButton>}>
        <p className="text-muted">It may have been removed.</p>
      </EmptyState>
    ) : (
      <ErrorState error={campaign.error} onRetry={() => campaign.refetch()} />
    );
  } else {
    body = (
      <div className="stack">
        <CampaignForm key={`c-${id}`} storeId={storeId} saved={campaign.data} onDirtyChange={onDirtyChange} onSaved={() => {}} />
        <BudgetForm key={`b-${id}-${campaign.data.budget?.updatedAt ?? 'none'}`} storeId={storeId} campaign={campaign.data} currencies={currencies} precisions={precisions} readOnly={!isStaffWritable(campaign.data)} />
      </div>
    );
  }
  return (
    <>
      {body}
      <UnsavedChangesPrompt blocker={blocker} />
    </>
  );
}

function Gate({ storeId }) {
  const { id } = useParams();
  const access = usePricingAccess();
  if (!access.canManagePromotions) {
    return <AccessNotice what="Campaigns" code={Codes.PROMOTION_MANAGE} platformCode={Codes.PLATFORM_PROMOTION_MANAGE} isMarketStall={access.isMarketStall} hasCode={access.hasPromotionCode} />;
  }
  return <Editor key={`${storeId}-${id ?? 'new'}`} storeId={storeId} id={id} />;
}

/** /pricing/campaigns/new and /pricing/campaigns/:id (TASK-008 slice 2, backend E05-T11). */
export function CampaignPage() {
  return <RequireStore>{(storeId) => <Gate storeId={storeId} />}</RequireStore>;
}

export default CampaignPage;
