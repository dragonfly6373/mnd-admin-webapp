import { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { PageActions, usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { isApiRequestError } from '@common/api/api-error.js';
import { EmptyState, ErrorState, LinkButton, LoadingState, UnsavedChangesPrompt, useUnsavedChanges } from '@common/components/ui';
import { RequireStore, useStoreSettings } from '@features/storeconfig';
import { AccessNotice } from '../components/AccessNotice.jsx';
import { SlotPriceOverrideForm } from '../components/SlotPriceOverrideForm.jsx';
import { useSlotPriceOverride } from '../hooks/usePricing.js';
import { usePricingAccess } from '../hooks/usePricingAccess.js';
import { Codes } from '../utils/pricing-copy.js';

function Editor({ storeId, id }) {
  const creating = !id;
  const navigate = useNavigate();
  const override = useSlotPriceOverride(storeId, id, { enabled: !creating });
  const settings = useStoreSettings(storeId);
  const [dirty, setDirty] = useState(false);
  const [createdId, setCreatedId] = useState(null);
  const blocker = useUnsavedChanges(dirty && !createdId);
  const onDirty = useCallback((d) => setDirty(d), []);
  usePageTitle(creating ? 'New price override' : 'Price override');
  const currencies = settings.data?.supportedCurrencies ?? [];
  const precisions = new Map(currencies.map((c) => [c.code, c.precision]));
  const back = <PageActions><LinkButton to="/pricing/slot-overrides" icon="arrow-left">All overrides</LinkButton></PageActions>;
  const form = (saved) => (
    <SlotPriceOverrideForm key={saved ? `${saved.id}:${saved.version}` : 'new'} storeId={storeId} saved={saved} precisions={precisions} currencies={currencies} defaultCurrency={settings.data?.defaultCurrencyCode ?? ''}
      onDirtyChange={onDirty} onSaved={(o, created) => { if (created) { setCreatedId(o.id); navigate(`/pricing/slot-overrides/${encodeURIComponent(o.id)}`, { replace: true }); } }} />
  );
  let body;
  if (creating) body = settings.isPending ? <LoadingState label="Loading store settings…" /> : form(null);
  else if (override.isPending || settings.isPending) body = <LoadingState label="Loading the override…" />;
  else if (override.isError) {
    body = isApiRequestError(override.error) && override.error.kind === 'not-found'
      ? <EmptyState title="Override not found" actions={<LinkButton to="/pricing/slot-overrides">Back to overrides</LinkButton>}><p className="text-muted">It may have been deleted.</p></EmptyState>
      : <ErrorState error={override.error} onRetry={() => override.refetch()} />;
  } else body = form(override.data);
  return (<div className="stack">{back}{body}<UnsavedChangesPrompt blocker={blocker} /></div>);
}

function Gate({ storeId }) {
  const { id } = useParams();
  const access = usePricingAccess();
  if (!access.canManagePriceLists) return <AccessNotice what="Slot price overrides" code={Codes.PRICING_MANAGE} platformCode={Codes.PLATFORM_PRICING_MANAGE} isMarketStall={access.isMarketStall} hasCode={access.hasPricingCode} />;
  return <Editor key={`${storeId}-${id ?? 'new'}`} storeId={storeId} id={id} />;
}

/** /pricing/slot-overrides/new and /:id: create or edit one slot price override (TASK-028, backend E05-T09). */
export function SlotPriceOverridePage() {
  return <RequireStore>{(storeId) => <Gate storeId={storeId} />}</RequireStore>;
}
