import { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { PageActions, usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { isApiRequestError } from '@common/api/api-error.js';
import { EmptyState, ErrorState, LinkButton, LoadingState, UnsavedChangesPrompt, useUnsavedChanges } from '@common/components/ui';
import { RequireStore, useStoreSettings } from '@features/storeconfig';
import { AccessNotice } from '../components/AccessNotice.jsx';
import { SlotMarkdownRuleForm } from '../components/SlotMarkdownRuleForm.jsx';
import { useSlotMarkdownRule } from '../hooks/usePricing.js';
import { usePricingAccess } from '../hooks/usePricingAccess.js';
import { Codes } from '../utils/pricing-copy.js';

function Editor({ storeId, id }) {
  const creating = !id;
  const navigate = useNavigate();
  const rule = useSlotMarkdownRule(storeId, id, { enabled: !creating });
  const settings = useStoreSettings(storeId);
  const [dirty, setDirty] = useState(false);
  const [createdId, setCreatedId] = useState(null);
  const blocker = useUnsavedChanges(dirty && !createdId);
  const onDirty = useCallback((d) => setDirty(d), []);
  usePageTitle(creating ? 'New markdown rule' : (rule.data?.name ?? 'Markdown rule'));
  const currencies = settings.data?.supportedCurrencies ?? [];
  const precisions = new Map(currencies.map((c) => [c.code, c.precision]));
  const back = <PageActions><LinkButton to="/pricing/slot-markdown" icon="arrow-left">All rules</LinkButton></PageActions>;
  const form = (saved) => (
    <SlotMarkdownRuleForm key={saved ? `${saved.id}:${saved.version}` : 'new'} storeId={storeId} saved={saved} precisions={precisions} currencies={currencies} defaultCurrency={settings.data?.defaultCurrencyCode ?? ''}
      onDirtyChange={onDirty} onSaved={(r, created) => { if (created) { setCreatedId(r.id); navigate(`/pricing/slot-markdown/${encodeURIComponent(r.id)}`, { replace: true }); } }} />
  );
  let body;
  if (creating) body = settings.isPending ? <LoadingState label="Loading store settings…" /> : form(null);
  else if (rule.isPending || settings.isPending) body = <LoadingState label="Loading the rule…" />;
  else if (rule.isError) {
    body = isApiRequestError(rule.error) && rule.error.kind === 'not-found'
      ? <EmptyState title="Rule not found" actions={<LinkButton to="/pricing/slot-markdown">Back to rules</LinkButton>}><p className="text-muted">It may have been deleted.</p></EmptyState>
      : <ErrorState error={rule.error} onRetry={() => rule.refetch()} />;
  } else body = form(rule.data);
  return (<div className="stack">{back}{body}<UnsavedChangesPrompt blocker={blocker} /></div>);
}

function Gate({ storeId }) {
  const { id } = useParams();
  const access = usePricingAccess();
  if (!access.canManagePriceLists) return <AccessNotice what="Slot markdown rules" code={Codes.PRICING_MANAGE} platformCode={Codes.PLATFORM_PRICING_MANAGE} isMarketStall={access.isMarketStall} hasCode={access.hasPricingCode} />;
  return <Editor key={`${storeId}-${id ?? 'new'}`} storeId={storeId} id={id} />;
}

/** /pricing/slot-markdown/new and /:id: create or edit one markdown rule (TASK-028, backend E05-T09). */
export function SlotMarkdownRulePage() {
  return <RequireStore>{(storeId) => <Gate storeId={storeId} />}</RequireStore>;
}
