// DEV ONLY (Plan 6): every widget in its states, for review in the real app. The route exists only when
// import.meta.env.DEV is true, so production builds contain neither the route nor this module.
import { useMemo, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Combobox,
  ConfirmDialog,
  DataTable,
  DateRangeField,
  DateText,
  Dialog,
  Drawer,
  EmptyState,
  ErrorState,
  FileDrop,
  FilterBar,
  FormActions,
  FormErrorSummary,
  IconButton,
  KeyValueList,
  MediaGrid,
  LoadingState,
  MenuButton,
  MetricCard,
  MoneyText,
  Pagination,
  Popover,
  ProgressBar,
  QuantityText,
  RadioGroup,
  SearchInput,
  Select,
  Spinner,
  StatusBadge,
  Switch,
  Tabs,
  TextArea,
  TextInput,
  Timeline,
  Tooltip,
  TreeView,
  useNotify,
  useUrlFilters,
} from '@common/components/ui';
import { ApiRequestError, ErrorKind } from '@common/api/api-error.js';

const ORDER_STATUS = {
  completed: { tone: 'success', label: 'Completed' },
  awaiting_fulfillment: { tone: 'info', label: 'Awaiting fulfillment' },
  pending_payment: { tone: 'warning', label: 'Pending payment' },
  cancelled: { tone: 'danger', label: 'Cancelled' },
};

const SAMPLE_VALIDATION = new ApiRequestError({
  kind: ErrorKind.VALIDATION,
  status: 400,
  errors: [
    { code: 'VALIDATION_ERROR', message: 'name: must not be blank' },
    { code: 'VALIDATION_ERROR', message: 'The store is archived' },
  ],
});

const SAMPLE_ORDERS = Array.from({ length: 23 }, (_, i) => {
  const statuses = ['completed', 'awaiting_fulfillment', 'pending_payment', 'cancelled'];
  return {
    id: `o${i + 1}`,
    number: `SAMPLE-${2041 + i}`,
    customer: `Sample customer ${String.fromCharCode(65 + (i % 26))}`,
    status: statuses[i % statuses.length],
    total: 150000 + ((i * 137000) % 1900000),
    placed: `2026-11-${String(1 + (i % 17)).padStart(2, '0')}`,
  };
});

const CATEGORY_TREE = [
  { id: 'apparel', label: 'Apparel', children: [{ id: 'tshirts', label: 'T-shirts' }, { id: 'bags', label: 'Bags', children: [{ id: 'totes', label: 'Totes' }] }] },
  { id: 'home', label: 'Home', children: [{ id: 'mugs', label: 'Mugs' }] },
];
const CATEGORY_OPTIONS = [
  { value: 'tshirts', label: 'Apparel › T-shirts' },
  { value: 'totes', label: 'Apparel › Bags › Totes' },
  { value: 'mugs', label: 'Home › Mugs' },
];
const LIMIT = 5;

/** Sample order list wired like a real page: filters in the URL, client-side sort and paging over fixtures. */
function SampleOrderList() {
  const { filters, setFilters, reset } = useUrlFilters({ q: '', status: '', from: '', to: '', sort: 'number', dir: 'ascending', page: '0' });
  const [selected, setSelected] = useState(() => new Set());
  const [lastAction, setLastAction] = useState('none yet');

  const matching = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    const rows = SAMPLE_ORDERS.filter(
      (o) =>
        (!q || o.number.toLowerCase().includes(q) || o.customer.toLowerCase().includes(q)) &&
        (!filters.status || o.status === filters.status) &&
        (!filters.from || o.placed >= filters.from) &&
        (!filters.to || o.placed <= filters.to),
    );
    const factor = filters.dir === 'descending' ? -1 : 1;
    return [...rows].sort((a, b) => (a[filters.sort] > b[filters.sort] ? factor : a[filters.sort] < b[filters.sort] ? -factor : 0));
  }, [filters]);
  const page = Number(filters.page);
  const rows = matching.slice(page * LIMIT, page * LIMIT + LIMIT);

  const active = [
    filters.q && { key: 'q', label: `Search: ${filters.q}`, onRemove: () => setFilters({ q: '' }) },
    filters.status && { key: 'status', label: `Status: ${ORDER_STATUS[filters.status].label}`, onRemove: () => setFilters({ status: '' }) },
    (filters.from || filters.to) && { key: 'placed', label: `Placed: ${filters.from || '…'} – ${filters.to || '…'}`, onRemove: () => setFilters({ from: '', to: '' }) },
  ].filter(Boolean);

  return (
    <div className="stack">
      <FilterBar label="Sample order filters" active={active} onClearAll={reset}>
        <SearchInput label="Search orders" value={filters.q} onChange={(q) => setFilters({ q }, { replace: true })} placeholder="Order number or customer" />
        <Select
          label="Status"
          value={filters.status}
          onChange={(event) => setFilters({ status: event.target.value })}
          options={[{ value: '', label: 'Any status' }, ...Object.entries(ORDER_STATUS).map(([value, { label }]) => ({ value, label }))]}
        />
        <DateRangeField legend="Placed" from={filters.from} to={filters.to} onChange={({ from, to }) => setFilters({ from, to })} />
      </FilterBar>
      <DataTable
        caption={`Sample orders (${matching.length} matching; filters live in the URL)`}
        columns={[
          { id: 'number', header: 'Order', rowHeader: true, sortable: true, cell: (r) => r.number },
          { id: 'customer', header: 'Customer', sortable: true, cell: (r) => r.customer },
          { id: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.status} map={ORDER_STATUS} /> },
          { id: 'placed', header: 'Placed', sortable: true, cell: (r) => <DateText value={r.placed} /> },
          { id: 'total', header: 'Total', align: 'end', sortable: true, cell: (r) => <MoneyText amount={r.total} currency="VND" /> },
        ]}
        rows={rows}
        getRowLabel={(r) => r.number}
        sort={{ id: filters.sort, direction: filters.dir }}
        onSortChange={({ id, direction }) => setFilters({ sort: id, dir: direction })}
        selected={selected}
        onSelectionChange={setSelected}
        rowActions={(r) => [
          { id: 'view', label: 'View', icon: 'open-in-new', onSelect: () => setLastAction(`View ${r.number}`) },
          { id: 'cancel', label: 'Cancel order', icon: 'close-circle-outline', tone: 'danger', disabled: r.status === 'cancelled', onSelect: () => setLastAction(`Cancel ${r.number}`) },
        ]}
        empty={<EmptyState title="No orders match these filters" actions={<Button onClick={reset}>Clear filters</Button>} />}
      />
      <Pagination label="Sample orders pages" page={page} limit={LIMIT} total={matching.length} onPageChange={(next) => setFilters({ page: String(next) })} />
      <p className="text-small" role="status">{selected.size} selected · last row action: {lastAction}</p>
    </div>
  );
}

function SamplePickers() {
  const [category, setCategory] = useState('totes');
  const [treeSelected, setTreeSelected] = useState('totes');
  const [media, setMedia] = useState([{ id: 'm1', label: 'Front image' }]);
  return (
    <div className="content-grid content-grid--main">
      <div className="stack">
        <Combobox label="Category" options={CATEGORY_OPTIONS} value={category} onChange={setCategory} help="Type to filter; arrows and Enter choose." />
        <TreeView label="Category tree" nodes={CATEGORY_TREE} defaultExpanded={['apparel', 'bags']} selected={treeSelected} onSelect={setTreeSelected} />
      </div>
      <div className="stack">
        <FileDrop
          label="Choose images"
          accept="image/*"
          multiple
          maxSize={2 * 1024 * 1024}
          onFiles={(files) =>
            setMedia((current) => [...current, ...files.map((f) => ({ id: crypto.randomUUID(), label: f.name, url: URL.createObjectURL(f) }))])
          }
        />
        <MediaGrid
          label="Product images"
          items={media}
          onRemove={(id) =>
            setMedia((current) => {
              const gone = current.find((m) => m.id === id);
              if (gone?.url) URL.revokeObjectURL(gone.url);
              return current.filter((m) => m.id !== id);
            })
          }
        />
      </div>
    </div>
  );
}

export function UiReviewPage() {
  const { notify } = useNotify();
  const [pending, setPending] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [density, setDensity] = useState('comfortable');
  const [overlay, setOverlay] = useState(null); // 'dialog' | 'drawer' | 'confirm'
  const [lastAction, setLastAction] = useState('none yet');

  return (
    <main id="main-content" className="page-content stack">
      <div className="page-header">
        <div className="stack">
          <p className="eyebrow">Development only</p>
          <h1>UI widgets</h1>
        </div>
      </div>
      <Alert tone="info">Every Plan 6 widget in its states. This page is not part of production builds.</Alert>

      <Card title="Buttons">
        <div className="inline">
          <Button variant="primary" icon="plus">Primary</Button>
          <Button>Default</Button>
          <Button variant="action" icon="check">Action</Button>
          <Button variant="danger" icon="delete-outline">Danger</Button>
          <Button disabled>Disabled</Button>
          <Button variant="primary" pending={pending} pendingLabel="Saving…" onClick={() => { setPending(true); setTimeout(() => setPending(false), 1500); }}>
            Save (click for pending)
          </Button>
          <IconButton icon="pencil-outline" label="Edit sample" />
          <IconButton icon="dots-vertical" label="More actions" />
        </div>
      </Card>

      <Card title="Badges and alerts">
        <div className="inline">
          <Badge>Neutral</Badge>
          {Object.keys(ORDER_STATUS).map((s) => <StatusBadge key={s} status={s} map={ORDER_STATUS} />)}
          <StatusBadge status="unknown_status" map={ORDER_STATUS} />
        </div>
        <Alert tone="info" title="Info.">Plain note.</Alert>
        <Alert tone="success" title="Saved.">Visual example only.</Alert>
        <Alert tone="warning" title="Low stock:">3 sample variants.</Alert>
        <Alert tone="danger" title="Could not save" actions={<Button icon="refresh">Try again</Button>}>
          <p>The server could not complete the request.</p>
        </Alert>
        <div className="inline">
          <Button onClick={() => notify({ tone: 'success', title: 'Saved', body: 'Toast example.' })}>Show success toast</Button>
          <Button onClick={() => notify({ tone: 'danger', title: 'Failed', body: 'Stays until dismissed.' })}>Show error toast</Button>
        </div>
      </Card>

      <Card title="Data display">
        <div className="content-grid content-grid--metrics">
          <MetricCard label="Orders today" value="5" hint="Sample value" />
          <MetricCard label="Low stock" value="3" badge={<Badge tone="warning">Review needed</Badge>} />
        </div>
        <div className="content-grid content-grid--main">
          <KeyValueList
            totals
            items={[
              { term: 'Subtotal', value: <MoneyText amount={1150000} currency="VND" /> },
              { term: 'Shipping', value: <MoneyText amount={50000} currency="VND" /> },
              { term: 'Total', value: <MoneyText amount={1200000} currency="VND" /> },
            ]}
          />
          <Timeline items={[{ key: 'c', title: 'Captured 1.200.000 ₫', meta: 'VNPAY, sample' }, { key: 'a', title: 'Authorized', meta: 'VNPAY, sample' }]} />
        </div>
        <p>
          Quantity <QuantityText value={12345} />, USD <MoneyText amount={12.5} currency="USD" />, date <DateText value="2026-11-17T10:15:00Z" />.
        </p>
      </Card>

      <Card title="Tabs">
        <Tabs
          label="Sample sections"
          tabs={[
            { id: 'summary', label: 'Summary', panel: <p>Summary panel. Use the arrow keys, Home and End.</p> },
            { id: 'items', label: 'Items', panel: <p>Items panel.</p> },
            { id: 'archived', label: 'Archived', panel: <p>Never shown.</p>, disabled: true },
            { id: 'history', label: 'History', panel: <p>History panel.</p> },
          ]}
        />
      </Card>

      <Card title="Form">
        <form
          className="stack"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            setSubmitError(SAMPLE_VALIDATION);
          }}
        >
          <FormErrorSummary error={submitError} fieldIds={{ name: 'ui-store-name' }} labels={{ name: 'Store name' }} />
          <div className="form-grid">
            <TextInput id="ui-store-name" label="Store name" required help="Shown to customers." error={submitError?.fieldErrors.name} />
            <Select label="Default currency" options={[{ value: 'VND', label: 'VND - Vietnamese dong' }, { value: 'USD', label: 'USD - US dollar' }]} />
            <TextInput label="Store ID" defaultValue="store_sample_01" readOnly className="text-mono" />
            <TextInput label="Support email" type="email" defaultValue="support@" error="Enter a complete email address." />
          </div>
          <TextArea label="Notes" defaultValue="Sample notes." />
          <Checkbox label="Show low-stock warnings" defaultChecked />
          <Switch label="Accept orders" help="Turn off to pause checkout." defaultChecked />
          <RadioGroup legend="Row density" value={density} onChange={setDensity} options={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]} />
          <FormActions>
            <Button onClick={() => setSubmitError(null)}>Reset</Button>
            <Button type="submit" variant="primary">Save (shows the error summary)</Button>
          </FormActions>
        </form>
      </Card>

      <Card title="Overlays and menus">
        <div className="inline">
          <Button onClick={() => setOverlay('dialog')}>Open dialog</Button>
          <Button onClick={() => setOverlay('drawer')}>Open drawer</Button>
          <Button variant="danger" onClick={() => setOverlay('confirm')}>Cancel order…</Button>
          <Popover label="Popover" buttonProps={{ icon: 'chevron-down' }}>
            {({ close }) => (
              <>
                <p className="text-small">Ordinary content in Tab order. Escape closes.</p>
                <Button onClick={close}>Done</Button>
              </>
            )}
          </Popover>
          <MenuButton
            label="Actions for SAMPLE-2042"
            iconOnly
            items={[
              { id: 'edit', label: 'Edit', icon: 'pencil-outline', onSelect: () => setLastAction('Edit') },
              { id: 'dup', label: 'Duplicate', icon: 'content-copy', onSelect: () => setLastAction('Duplicate') },
              { id: 'exp', label: 'Export', icon: 'download', disabled: true, onSelect: () => setLastAction('Export') },
              { id: 'del', label: 'Delete', icon: 'delete-outline', tone: 'danger', onSelect: () => setLastAction('Delete') },
            ]}
          />
          <MenuButton label="Bulk actions" icon="chevron-down" items={[{ id: 'a', label: 'Archive', onSelect: () => setLastAction('Archive') }]} />
          <Tooltip content="Copies the order number">
            <Button icon="content-copy" aria-label="Copy order number" className="button--icon" />
          </Tooltip>
          <Spinner label="Saving" />
        </div>
        <p className="text-small" role="status">Last menu action: {lastAction}</p>
        <ProgressBar label="Import progress" value={45} max={120} />
        <Dialog
          open={overlay === 'dialog'}
          onClose={() => setOverlay(null)}
          title="Edit store name"
          description="Changes apply to every sales channel."
          actions={<><Button variant="primary" onClick={() => setOverlay(null)}>Save</Button><Button onClick={() => setOverlay(null)}>Cancel</Button></>}
        >
          <TextInput label="Store name" defaultValue="Sample Store" data-autofocus />
        </Dialog>
        <Drawer open={overlay === 'drawer'} onClose={() => setOverlay(null)} title="SAMPLE-2042">
          <KeyValueList items={[{ term: 'Customer', value: 'Sample customer B' }, { term: 'Total', value: <MoneyText amount={1200000} currency="VND" /> }]} />
          <Button onClick={() => setOverlay(null)}>Close drawer</Button>
        </Drawer>
        <ConfirmDialog
          open={overlay === 'confirm'}
          title="Cancel SAMPLE-2043?"
          confirmLabel="Cancel order"
          onConfirm={() => { setOverlay(null); setLastAction('Cancelled SAMPLE-2043'); }}
          onCancel={() => setOverlay(null)}
        >
          The customer is notified and the reserved stock is released.
        </ConfirmDialog>
      </Card>

      <Card title="Data: table, filters, pagination">
        <SampleOrderList />
      </Card>

      <Card title="Pickers and files">
        <SamplePickers />
      </Card>

      <Card title="Feedback states">
        <LoadingState label="Loading orders…" />
        <EmptyState title="No orders match these filters" actions={<Button>Clear filters</Button>}>
          <p className="text-muted">Clear the filters to see all orders.</p>
        </EmptyState>
        <ErrorState error={new ApiRequestError({ kind: ErrorKind.NETWORK })} onRetry={() => {}} />
      </Card>
    </main>
  );
}

export default UiReviewPage;
