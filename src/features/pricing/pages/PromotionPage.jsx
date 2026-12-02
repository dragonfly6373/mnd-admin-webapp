import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';
import { usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { EmptyState, ErrorState, LinkButton, LoadingState, UnsavedChangesPrompt, useUnsavedChanges } from '@common/components/ui';
import { RequireStore, useStoreSettings } from '@features/storeconfig';
import { AccessNotice } from '../components/AccessNotice.jsx';
import { PromotionForm } from '../components/PromotionForm.jsx';
import { MAX_PAGE } from '../api/pricing-api.js';
import { usePricingAccess } from '../hooks/usePricingAccess.js';
import { useCampaigns, usePromotion } from '../hooks/usePricing.js';
import { Codes } from '../utils/pricing-copy.js';
import { STANDARD } from '../utils/campaign-form.js';

const NO_PRECISIONS = new Map();

function Editor({ storeId, id }) {
  const navigate = useNavigate();
  const creating = !id;
  const promotion = usePromotion(storeId, id, { enabled: !creating });
  const settings = useStoreSettings(storeId);
  const campaigns = useCampaigns(storeId, { page: 0, limit: MAX_PAGE });
  const [dirty, setDirty] = useState(false);
  const [createdId, setCreatedId] = useState(null);
  const onDirtyChange = useCallback((value) => setDirty(value), []);
  const blocker = useUnsavedChanges(dirty && !createdId);
  useEffect(() => {
    if (createdId) navigate(`/pricing/promotions/${encodeURIComponent(createdId)}`, { replace: true });
  }, [createdId, navigate]);
  usePageTitle(creating ? 'New promotion' : (promotion.data?.code ?? 'Promotion'));

  const currencies = settings.data?.supportedCurrencies ?? [];
  const precisions = useMemo(() => (settings.data ? new Map(settings.data.supportedCurrencies.map((c) => [c.code, c.precision])) : NO_PRECISIONS), [settings.data]);
  // Staff may join only standard campaigns; the promotion's own campaign stays listed so a saved link is not lost.
  const choices = (campaigns.data?.rows ?? []).filter((c) => c.campaignType === STANDARD || c.id === promotion.data?.campaignId);

  let body;
  if (!creating && (promotion.isPending || settings.isPending)) body = <LoadingState label="Loading promotion…" />;
  else if (!creating && promotion.isError) {
    body = isApiRequestError(promotion.error) && promotion.error.kind === ErrorKind.NOT_FOUND ? (
      <EmptyState title="Promotion not found" actions={<LinkButton to="/pricing/promotions">Back to promotions</LinkButton>}>
        <p className="text-muted">It may have been removed. Promotions are never deleted from here; set one to inactive to switch it off.</p>
      </EmptyState>
    ) : (
      <ErrorState error={promotion.error} onRetry={() => promotion.refetch()} />
    );
  } else if (settings.isPending || campaigns.isPending) body = <LoadingState label="Loading…" />;
  else {
    body = <PromotionForm key={id ?? 'new'} storeId={storeId} saved={creating ? null : promotion.data} campaigns={choices} currencies={currencies} precisions={precisions} onDirtyChange={onDirtyChange} onSaved={(detail, created) => created && setCreatedId(detail.id)} />;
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
    return <AccessNotice what="Promotions" code={Codes.PROMOTION_MANAGE} platformCode={Codes.PLATFORM_PROMOTION_MANAGE} isMarketStall={access.isMarketStall} hasCode={access.hasPromotionCode} />;
  }
  return <Editor key={`${storeId}-${id ?? 'new'}`} storeId={storeId} id={id} />;
}

/** /pricing/promotions/new and /pricing/promotions/:id (TASK-008 slice 2, backend E05-T11). */
export function PromotionPage() {
  return <RequireStore>{(storeId) => <Gate storeId={storeId} />}</RequireStore>;
}

export default PromotionPage;
