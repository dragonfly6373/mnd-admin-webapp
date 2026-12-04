import { Link } from 'react-router';
import { Alert, Button, DataTable, DateText, EmptyState, MoneyText, Pagination, SavedViewControls, Select, useNotify, useUrlFilters } from '@common/components/ui';
import { pickFilters, useApplySavedFilters } from '@common/hooks/useSavedFilterKeys.js';
import { useCurrentStore, RequireStore } from '@features/storeconfig';
import { useReconcileFromWorklist, usePaymentAccess, useReconciliationWorklist } from '../hooks/usePayments.js';
import { providerName, reconcileFailure, reconcileOutcome } from '../utils/payment-money.js';
import { normalizeWorklistKind } from '../utils/worklist-kind.js';

const PAGE_SIZES = ['20', '30', '50', '100'];
// Saved with a view (TASK-046): the page size only. The route has no filter (the worklist is one fixed state), and the page
// number moves with the data, and the kind filter (TASK-053) is a view of the list, not a setting.
const SAVED_KEYS = ['limit'];
const DEFAULTS = { page: '0', limit: '30', kind: '' };
const KIND_OPTIONS = [{ value: '', label: 'All' }, { value: 'capture', label: 'Capture' }, { value: 'refund', label: 'Refund' }];
const KIND = { capture: 'Capture', refund: 'Refund' };
const code = (value) => (value ? <code className="text-mono">{value}</code> : <span className="text-muted">None</span>);

function Worklist({ storeId }) {
  const { canManage } = usePaymentAccess();
  const { notify } = useNotify();
  const { filters, setFilters, isDefault } = useUrlFilters(DEFAULTS);
  const applyView = useApplySavedFilters(setFilters, SAVED_KEYS);
  const limit = PAGE_SIZES.includes(filters.limit) ? Number(filters.limit) : 30;
  const page = Number(filters.page) || 0;
  // The store allows at most the first 1000 rows (`(page + 1) * limit`); a page beyond it would be a 400.
  const safePage = Math.min(page, Math.max(0, Math.floor(1000 / limit) - 1));
  // An edited URL with any other value is treated as All; only capture or refund is ever sent to the store.
  const kind = normalizeWorklistKind(filters.kind);
  const worklist = useReconciliationWorklist(storeId, { page: safePage, limit, operationKind: kind });
  const reconcile = useReconcileFromWorklist(storeId);
  const { permissions } = useCurrentStore();
  const canReadOrders = permissions.includes('order.read');

  const check = (row) =>
    reconcile.mutate(
      { kind: row.operationKind, paymentId: row.paymentId, operationId: row.operationId },
      { onSuccess: (saved) => notify(reconcileOutcome(row.operationKind, saved?.status)), onError: (error) => notify(reconcileFailure(error)) },
    );

  const columns = [
    {
      id: 'order',
      header: 'Order',
      rowHeader: true,
      cell: (r) => {
        if (!r.orderId) return <span className="text-muted">No order in this store</span>;
        const label = r.orderDisplayId ? `#${r.orderDisplayId}` : r.orderId;
        return canReadOrders ? <Link to={`/orders/${encodeURIComponent(r.orderId)}/payments`}>{label}</Link> : label;
      },
    },
    { id: 'kind', header: 'Operation', cell: (r) => KIND[r.operationKind] ?? r.operationKind },
    { id: 'amount', header: 'Amount', align: 'end', cell: (r) => <MoneyText amount={r.amount} currency={r.currencyCode?.toUpperCase()} /> },
    { id: 'provider', header: 'Provider', cell: (r) => providerName(r.providerId) || code(null) },
    { id: 'created', header: 'Started', cell: (r) => (r.createdAt ? <DateText value={r.createdAt} dateStyle="medium" timeStyle="short" /> : code(null)) },
    { id: 'updated', header: 'Last change', cell: (r) => (r.updatedAt ? <DateText value={r.updatedAt} dateStyle="medium" timeStyle="short" /> : code(null)) },
    { id: 'operation', header: 'Operation ID', cell: (r) => code(r.operationId) },
  ];

  return (
    <div className="stack">
      <p className="field-help">
        Captures and refunds that the payment provider has not answered yet, newest first. Their amounts stay reserved until they are settled.
        {!canManage && ' Checking with the provider needs the payment management permission in this store.'}
      </p>
      <SavedViewControls entity="payments-reconciliation" current={pickFilters(filters, SAVED_KEYS)} isDefault={isDefault} onApply={applyView} />
      <Select label="Operation" value={kind} onChange={(e) => setFilters({ kind: e.target.value })} options={KIND_OPTIONS} />
      <Select label="Rows per page" value={String(limit)} onChange={(e) => setFilters({ limit: e.target.value, page: '0' })} options={PAGE_SIZES.map((n) => ({ value: n, label: n }))} />
      {page !== safePage && <Alert tone="info">The store shows the first 1000 rows only. Showing the last page it allows.</Alert>}
      <DataTable
        caption={`Payments awaiting reconciliation in store ${storeId}`}
        columns={columns}
        rows={worklist.data?.rows ?? []}
        getRowId={(r) => `${r.operationKind}:${r.operationId}`}
        getRowLabel={(r) => `${r.operationKind} ${r.operationId}`}
        rowActions={canManage ? (r) => [{ id: 'reconcile', label: 'Check with the provider', icon: 'refresh', disabled: reconcile.isPending, onSelect: () => check(r) }] : undefined}
        loading={worklist.isFetching}
        error={worklist.error}
        onRetry={() => worklist.refetch()}
        empty={
          <EmptyState title={kind ? `No ${kind} is waiting for the provider` : 'Nothing is waiting for the provider'}>
            <p className="text-muted">{kind ? `Every ${kind} in this store has been settled. Choose All to see both kinds.` : 'Every capture and refund in this store has been settled.'}</p>
          </EmptyState>
        }
      />
      {worklist.data && worklist.data.total > 0 && (
        <Pagination label="Reconciliation worklist pages" page={safePage} limit={limit} total={worklist.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />
      )}
      {worklist.data && worklist.data.total > 0 && <Button onClick={() => worklist.refetch()}>Refresh</Button>}
    </div>
  );
}

/** /payments/reconciliation: captures and refunds awaiting the provider, store-wide (TASK-046, backend E07-T34). */
export function ReconciliationWorklistPage() {
  return <RequireStore>{(storeId) => <Worklist key={storeId} storeId={storeId} />}</RequireStore>;
}

export default ReconciliationWorklistPage;
