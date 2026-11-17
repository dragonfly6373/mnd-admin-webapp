// DEV ONLY (Plan 6): every widget in its states, for review in the real app. The route exists only when
// import.meta.env.DEV is true, so production builds contain neither the route nor this module.
import { useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  DateText,
  EmptyState,
  ErrorState,
  FormActions,
  FormErrorSummary,
  IconButton,
  KeyValueList,
  LoadingState,
  MetricCard,
  MoneyText,
  QuantityText,
  RadioGroup,
  Select,
  StatusBadge,
  Switch,
  Tabs,
  TextArea,
  TextInput,
  Timeline,
  useNotify,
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

export function UiReviewPage() {
  const { notify } = useNotify();
  const [pending, setPending] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [density, setDensity] = useState('comfortable');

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
