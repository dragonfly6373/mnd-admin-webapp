import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { Card, DataTable, DateText, EmptyState, KeyValueList, LinkButton, MoneyText, Pagination, useUrlFilters } from '@common/components/ui';
import { RequireStore, useStoreSettings } from '@features/storeconfig';
import { StallOnlyGate, useStallReadsEnabled } from '../components/StallOnlyGate.jsx';
import { useStallFees } from '../hooks/useLocalMarket.js';
import { entryTypeLabel } from '../utils/operating-day.js';

const LIMIT = 20;

function Fees({ storeId }) {
  const { filters, setFilters } = useUrlFilters({ page: '0' });
  const page = Number(filters.page) || 0;
  const fees = useStallFees(storeId, { page, limit: LIMIT }, { enabled: useStallReadsEnabled() });
  const settings = useStoreSettings(storeId);
  const currency = settings.data?.defaultCurrencyCode ?? '';
  const digits = settings.data?.supportedCurrencies?.find((c) => c.code === currency)?.precision;
  const money = (value) => (value == null ? '—' : <MoneyText amount={value} currency={currency} digits={digits} />);
  const data = fees.data;
  return (
    <StallOnlyGate error={fees.error} pending={fees.isPending} onRetry={() => fees.refetch()}>
      <div className="stack">
        <PageActions><LinkButton to="/settings/stall" icon="arrow-left">Stall profile</LinkButton></PageActions>
        {data && (
          <Card title="Fee balance">
            <KeyValueList items={[{ term: 'Balance', value: money(data.balance) }, { term: 'Daily fee', value: money(data.dailyFee) }]} />
            <p className="text-small text-muted">The daily fee is taken from the balance for each day you open. Top-ups are recorded by platform staff after your bank transfer.</p>
          </Card>
        )}
        <DataTable
          caption="Fee ledger"
          columns={[
            { id: 'at', header: 'Recorded', rowHeader: true, cell: (e) => <DateText value={e.createdAt} /> },
            { id: 'type', header: 'Type', cell: (e) => entryTypeLabel(e.entryType) },
            { id: 'day', header: 'Operating day', cell: (e) => e.operatingDate ?? '—' },
            { id: 'amount', header: 'Amount', align: 'end', cell: (e) => money(e.amount) },
            { id: 'after', header: 'Balance after', align: 'end', cell: (e) => money(e.balanceAfter) },
            { id: 'note', header: 'Note', cell: (e) => [e.bankReference, e.reason].filter(Boolean).join(' · ') || '—' },
          ]}
          rows={data?.entries ?? []}
          getRowId={(e) => e.id}
          getRowLabel={(e) => `ledger entry ${e.id}`}
          loading={fees.isFetching}
          empty={<EmptyState title="No ledger entries yet"><p className="text-muted">Top-ups and daily fees appear here.</p></EmptyState>}
        />
        {data && data.entriesTotal > 0 && <Pagination label="Ledger pages" page={page} limit={LIMIT} total={data.entriesTotal} onPageChange={(next) => setFilters({ page: String(next) })} />}
      </div>
    </StallOnlyGate>
  );
}

/** /settings/stall/fees: the stall's fee balance and ledger, read only (TASK-031 slice 2, backend E19-T07). */
export function StallFeesPage() {
  return <RequireStore>{(storeId) => <Fees key={storeId} storeId={storeId} />}</RequireStore>;
}
