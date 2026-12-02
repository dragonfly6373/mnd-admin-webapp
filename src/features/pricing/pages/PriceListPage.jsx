import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';
import { usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { Alert, EmptyState, ErrorState, LinkButton, LoadingState, UnsavedChangesPrompt, useUnsavedChanges } from '@common/components/ui';
import { RequireStore, useStoreSettings } from '@features/storeconfig';
import { AccessNotice } from '../components/AccessNotice.jsx';
import { PriceListHeaderForm } from '../components/PriceListHeaderForm.jsx';
import { PriceListPricesForm } from '../components/PriceListPricesForm.jsx';
import { usePricingAccess } from '../hooks/usePricingAccess.js';
import { usePriceList } from '../hooks/usePricing.js';
import { Codes } from '../utils/pricing-copy.js';

const NO_PRECISIONS = new Map();

function Editor({ storeId, id }) {
  const navigate = useNavigate();
  const creating = !id;
  const list = usePriceList(storeId, id, { enabled: !creating });
  const settings = useStoreSettings(storeId);
  const [dirty, setDirty] = useState({ header: false, prices: false });
  const setHeaderDirty = useCallback((header) => setDirty((d) => (d.header === header ? d : { ...d, header })), []);
  const setPricesDirty = useCallback((prices) => setDirty((d) => (d.prices === prices ? d : { ...d, prices })), []);
  // After a create the page moves to the new list; the draft is saved by then, so it must not ask to discard it.
  const [createdId, setCreatedId] = useState(null);
  const blocker = useUnsavedChanges((dirty.header || dirty.prices) && !createdId);
  useEffect(() => {
    if (createdId) navigate(`/pricing/price-lists/${encodeURIComponent(createdId)}`, { replace: true });
  }, [createdId, navigate]);
  usePageTitle(creating ? 'New price list' : (list.data?.title ?? 'Price list'));

  const currencies = settings.data?.supportedCurrencies ?? [];
  const precisions = useMemo(() => (settings.data ? new Map(settings.data.supportedCurrencies.map((c) => [c.code, c.precision])) : NO_PRECISIONS), [settings.data]);

  let body;
  if (creating) {
    // After a create the page moves to the new list, where its prices are added.
    body = <PriceListHeaderForm storeId={storeId} saved={null} onDirtyChange={setHeaderDirty} onSaved={(detail) => setCreatedId(detail.id)} />;
  } else if (list.isPending || settings.isPending) {
    body = <LoadingState label="Loading price list…" />;
  } else if (list.isError) {
    body = isApiRequestError(list.error) && list.error.kind === ErrorKind.NOT_FOUND ? (
      <EmptyState title="Price list not found" actions={<LinkButton to="/pricing/price-lists">Back to price lists</LinkButton>}>
        <p className="text-muted">It may have been removed. Price lists are never deleted from here; set one to draft to switch it off.</p>
      </EmptyState>
    ) : (
      <ErrorState error={list.error} onRetry={() => list.refetch()} />
    );
  } else {
    // `key` resets both forms when the detail is read again after another person's change (updatedAt moves).
    body = (
      <div className="stack">
        {list.data.status === 'draft' && <Alert tone="info">This list is a draft, so its prices are not applied. Set it to active to use them.</Alert>}
        <PriceListHeaderForm key={`h-${list.data.id}`} storeId={storeId} saved={list.data} onDirtyChange={setHeaderDirty} onSaved={() => {}} />
        <PriceListPricesForm key={`p-${list.data.id}`} storeId={storeId} priceList={list.data} currencies={currencies} defaultCurrency={settings.data?.defaultCurrencyCode ?? currencies[0]?.code ?? ''} precisions={precisions} onDirtyChange={setPricesDirty} />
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
  if (!access.canManagePriceLists) {
    return <AccessNotice what="Price lists" code={Codes.PRICING_MANAGE} platformCode={Codes.PLATFORM_PRICING_MANAGE} isMarketStall={access.isMarketStall} hasCode={access.hasPricingCode} />;
  }
  return <Editor key={`${storeId}-${id ?? 'new'}`} storeId={storeId} id={id} />;
}

/** /pricing/price-lists/new and /pricing/price-lists/:id (TASK-008 slice 2, backend E05-T11). */
export function PriceListPage() {
  return <RequireStore>{(storeId) => <Gate storeId={storeId} />}</RequireStore>;
}

export default PriceListPage;
