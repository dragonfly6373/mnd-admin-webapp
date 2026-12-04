import { useMemo, useState } from 'react';
import { errorReason, isApiRequestError, isUnknownOutcome } from '@common/api/api-error.js';
import {
  Alert,
  Button,
  DataTable,
  DateText,
  Dialog,
  Drawer,
  FormErrorSummary,
  KeyValueList,
  Pagination,
  QuantityText,
  RadioGroup,
  Select,
  TextArea,
  TextInput,
  useNotify,
} from '@common/components/ui';
import { createIntentKeys } from '@common/utils/idempotency.js';
import { ADJUSTMENT_REASONS } from '../api/inventory-api.js';
import { useAdjustments, useAdjustStock, useCreateLevel, useUpdateIncoming } from '../hooks/useInventory.js';
import { ADJUSTMENT_REASON_LABELS, FORM_ERROR_KINDS, mapFieldErrors, toSummary } from '../utils/catalog-copy.js';
import { adjustmentBody, normalizeDecimal, quantityError, resultingStock, validateAdjustment } from '../utils/inventory-form.js';
import { WriteError } from './WriteError.jsx';

const REASON_OPTIONS = ADJUSTMENT_REASONS.map((value) => ({ value, label: ADJUSTMENT_REASON_LABELS[value] }));
const itemName = (level) => [level.sku, level.title].filter(Boolean).join(' · ') || level.inventoryItemId;

/** Server error state shared by these forms: inline for input/domain errors, `WriteError` for the rest. */
function useFormErrors(mutation, mapPath) {
  const serverError = isApiRequestError(mutation.error) ? mutation.error : null;
  const formError = serverError && FORM_ERROR_KINDS.has(serverError.kind) ? serverError : null;
  const summary = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: mapFieldErrors(formError, mapPath) }, [formError, mapPath]);
  return { serverError, formError, summary };
}

// Backend paths -> form fields. Module-level, so the error summary stays the same object between renders.
const adjustmentField = (path) => ({ quantity: 'amount', expectedStockedQuantity: 'amount' })[path] ?? path;
const incomingField = () => 'incoming';
const levelField = (path) => ({ stockedQuantity: 'stocked', incomingQuantity: 'incoming' })[path] ?? path;

/**
 * Record a stock change at one location with a reason (an append-only ledger row). The stocked quantity shown is
 * sent as the expected value, so a change based on an out-of-date screen is refused and the level reloaded (409).
 * Each deliberate change is sent with its own `Idempotency-Key` (backend ADR-102 §3); only after an unknown outcome the form locks and "Send again"
 * repeats the same body with the same key, so the server records the change once (TASK-056).
 */
export function AdjustStockDialog({ storeId, level, locationName, onClose }) {
  const [draft, setDraft] = useState({ direction: 'add', amount: '', reason: 'received', note: '' });
  const [clientErrors, setClientErrors] = useState(null);
  const adjust = useAdjustStock(storeId);
  const [keys] = useState(() => createIntentKeys());
  const [sent, setSent] = useState(null); // the body of an attempt whose outcome is unknown
  const { notify } = useNotify();
  const { serverError, formError, summary } = useFormErrors(adjust, adjustmentField);
  const errorFor = (key) => clientErrors?.fieldErrors[key] ?? summary?.fieldErrors[key];
  const after = quantityError(draft.amount, 'positive') ? null : resultingStock(level.stockedQuantity, draft);
  const pending = adjust.isPending;
  const locked = pending || sent !== null;

  const submit = (event) => {
    event.preventDefault();
    let body = sent;
    if (!body) {
      const errors = validateAdjustment(draft, level.stockedQuantity);
      if (Object.keys(errors).length) return setClientErrors(toSummary(errors));
      body = adjustmentBody(draft, level.stockedQuantity);
    }
    setClientErrors(null);
    adjust.mutate(
      { itemId: level.inventoryItemId, locationId: level.locationId, body, key: keys.keyFor(body) },
      {
        onError: (failure) => {
          keys.settle(failure);
          setSent(isUnknownOutcome(failure) ? body : null);
        },
        onSuccess: ({ level: saved }) => {
          keys.settle();
          notify(
            saved.overcommitted
              ? { tone: 'warning', title: 'Stock adjusted, now below reservations', body: `${itemName(level)} at ${locationName} has less stock than is reserved for orders.` }
              : { tone: 'success', title: 'Stock adjusted', body: `${itemName(level)} at ${locationName}: ${saved.stockedQuantity} in stock.` },
          );
          onClose();
        },
      },
    );
    return undefined;
  };

  return (
    <Dialog open title="Adjust stock" description={`${itemName(level)} at ${locationName}`} onClose={() => !pending && onClose()}>
      <form className="stack" onSubmit={submit} noValidate aria-label="Adjust stock">
        <KeyValueList
          items={[
            { term: 'In stock', value: <QuantityText value={Number(level.stockedQuantity)} /> },
            { term: 'Reserved (all stores)', value: <QuantityText value={Number(level.reservedQuantity)} /> },
          ]}
        />
        {serverError?.kind === 'conflict' && (
          <Alert tone="warning" title="Nothing was recorded.">
            {errorReason(serverError) === 'idempotencyKeyReused'
              ? 'This request was already used for another stock change. Close this window and start again.'
              : 'The stock changed while you were looking at it. The numbers were reloaded; check them and try again.'}
          </Alert>
        )}
        {isUnknownOutcome(serverError) && (
          <Alert tone="danger" live="assertive" title="No answer from the server.">
            The change may or may not have been recorded. Send it again: the server records it only once. If you close this window instead, check the stock history first.
          </Alert>
        )}
        {serverError && !formError && <WriteError error={serverError} />}
        <FormErrorSummary error={clientErrors ?? summary} fieldIds={{ amount: 'adjust-amount', reason: 'adjust-reason', note: 'adjust-note' }} labels={{ amount: 'Amount', reason: 'Reason', note: 'Note' }} />
        <fieldset className="stack fieldset--plain" disabled={locked}>
          <legend className="visually-hidden">Change</legend>
          <RadioGroup
            legend="Change"
            name="adjust-direction"
            value={draft.direction}
            onChange={(direction) => setDraft((d) => ({ ...d, direction }))}
            options={[{ value: 'add', label: 'Add stock' }, { value: 'remove', label: 'Remove stock' }]}
          />
          <TextInput
            id="adjust-amount"
            label="Amount"
            inputMode="decimal"
            required
            value={draft.amount}
            onChange={(e) => setDraft((d) => ({ ...d, amount: e.target.value }))}
            error={errorFor('amount')}
            help={after !== null ? `Stock after the change: ${after}` : undefined}
            data-autofocus
          />
          <Select id="adjust-reason" label="Reason" required value={draft.reason} onChange={(e) => setDraft((d) => ({ ...d, reason: e.target.value }))} options={REASON_OPTIONS} error={errorFor('reason')} />
          <TextArea
            id="adjust-note"
            label="Note"
            rows={2}
            maxLength={500}
            required={draft.reason === 'other'}
            value={draft.note}
            onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
            error={errorFor('note')}
            help="Kept with the change in the stock history."
          />
          {after !== null && after < Number(level.reservedQuantity) && after >= 0 && (
            <Alert tone="warning">This leaves less stock than is reserved for orders. It is recorded anyway, so a real loss can be entered.</Alert>
          )}
        </fieldset>
        <div className="inline">
          <Button type="submit" variant="primary" icon="plus-minus-variant" pending={pending} pendingLabel="Saving…">{sent ? 'Send again' : 'Record change'}</Button>
          <Button disabled={pending} onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Change the quantity on its way to a location (the only editable field of a level). */
export function IncomingDialog({ storeId, level, locationName, onClose }) {
  const [value, setValue] = useState(String(level.incomingQuantity ?? 0));
  const [error, setError] = useState(null);
  const update = useUpdateIncoming(storeId);
  const { notify } = useNotify();
  const { serverError, formError, summary } = useFormErrors(update, incomingField);
  const pending = update.isPending;

  const submit = (event) => {
    event.preventDefault();
    const problem = quantityError(value, 'non-negative');
    if (problem) return setError(problem);
    setError(null);
    update.mutate(
      { itemId: level.inventoryItemId, locationId: level.locationId, body: { incomingQuantity: normalizeDecimal(value) } },
      {
        onSuccess: () => {
          notify({ tone: 'success', title: 'Incoming quantity saved', body: `${itemName(level)} at ${locationName}` });
          onClose();
        },
      },
    );
    return undefined;
  };

  return (
    <Dialog open title="Incoming stock" description={`${itemName(level)} at ${locationName}`} onClose={() => !pending && onClose()}>
      <form className="stack" onSubmit={submit} noValidate aria-label="Incoming stock">
        {serverError && !formError && <WriteError error={serverError} />}
        <TextInput
          label="Incoming quantity"
          inputMode="decimal"
          required
          value={value}
          onChange={(e) => setValue(e.target.value)}
          error={error ?? summary?.fieldErrors.incoming ?? summary?.formErrors[0]}
          help="Stock ordered but not received. It does not change what can be sold."
          disabled={pending}
          data-autofocus
        />
        <div className="inline">
          <Button type="submit" variant="primary" icon="content-save-outline" pending={pending} pendingLabel="Saving…">Save</Button>
          <Button disabled={pending} onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Start stocking an item at a location it has no level at yet. Initial stock is recorded as "received". */
export function NewLevelDialog({ storeId, itemId, itemLabel, locationChoices, onClose }) {
  const [draft, setDraft] = useState({ locationId: locationChoices[0]?.value ?? '', stocked: '0', incoming: '0' });
  const [clientErrors, setClientErrors] = useState(null);
  const create = useCreateLevel(storeId);
  const { notify } = useNotify();
  const { serverError, formError, summary } = useFormErrors(create, levelField);
  const errorFor = (key) => clientErrors?.fieldErrors[key] ?? summary?.fieldErrors[key];
  const pending = create.isPending;

  const submit = (event) => {
    event.preventDefault();
    const errors = {};
    if (!draft.locationId) errors.locationId = 'Choose a location.';
    const stocked = quantityError(draft.stocked, 'non-negative');
    const incoming = quantityError(draft.incoming, 'non-negative');
    if (stocked) errors.stocked = stocked;
    if (incoming) errors.incoming = incoming;
    if (Object.keys(errors).length) return setClientErrors(toSummary(errors));
    setClientErrors(null);
    create.mutate(
      { itemId, body: { locationId: draft.locationId, stockedQuantity: normalizeDecimal(draft.stocked), incomingQuantity: normalizeDecimal(draft.incoming) } },
      {
        onSuccess: () => {
          notify({ tone: 'success', title: 'Location added', body: `${itemLabel} is now stocked at ${locationChoices.find((l) => l.value === draft.locationId)?.label}.` });
          onClose();
        },
      },
    );
    return undefined;
  };

  return (
    <Dialog open title="Stock at a new location" description={itemLabel} onClose={() => !pending && onClose()}>
      <form className="stack" onSubmit={submit} noValidate aria-label="Stock at a new location">
        {serverError && !formError && <WriteError error={serverError} />}
        <FormErrorSummary error={clientErrors ?? summary} fieldIds={{ locationId: 'level-location', stocked: 'level-stocked', incoming: 'level-incoming' }} labels={{ locationId: 'Location', stocked: 'In stock', incoming: 'Incoming' }} />
        {locationChoices.length === 0 ? (
          <Alert tone="info">This item is already stocked at every location. Add a stock location first.</Alert>
        ) : (
          <fieldset className="stack fieldset--plain" disabled={pending}>
            <legend className="visually-hidden">Level</legend>
            <Select id="level-location" label="Location" required value={draft.locationId} onChange={(e) => setDraft((d) => ({ ...d, locationId: e.target.value }))} options={locationChoices} error={errorFor('locationId')} />
            <TextInput id="level-stocked" label="In stock" inputMode="decimal" value={draft.stocked} onChange={(e) => setDraft((d) => ({ ...d, stocked: e.target.value }))} error={errorFor('stocked')} help="Recorded in the stock history as received." />
            <TextInput id="level-incoming" label="Incoming" inputMode="decimal" value={draft.incoming} onChange={(e) => setDraft((d) => ({ ...d, incoming: e.target.value }))} error={errorFor('incoming')} />
          </fieldset>
        )}
        <div className="inline">
          <Button type="submit" variant="primary" icon="plus" pending={pending} pendingLabel="Saving…" disabled={locationChoices.length === 0}>Add location</Button>
          <Button disabled={pending} onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Dialog>
  );
}

const HISTORY_LIMIT = 20;

/** The append-only stock history of one level, newest first. */
export function AdjustmentHistoryDrawer({ storeId, level, locationName, onClose }) {
  const [page, setPage] = useState(0);
  const history = useAdjustments(storeId, level.inventoryItemId, level.locationId, { page, limit: HISTORY_LIMIT });
  return (
    <Drawer open title="Stock history" onClose={onClose}>
      <div className="stack">
        <p className="text-muted">{itemName(level)} at {locationName}</p>
        <DataTable
          caption="Stock changes, newest first"
          columns={[
            { id: 'when', header: 'When', rowHeader: true, cell: (a) => <DateText value={a.createdAt} timeStyle="short" /> },
            { id: 'change', header: 'Change', align: 'end', cell: (a) => (Number(a.quantity) > 0 ? `+${a.quantity}` : a.quantity) },
            { id: 'after', header: 'In stock after', align: 'end', cell: (a) => a.stockedAfter },
            {
              id: 'reason',
              header: 'Reason',
              cell: (a) => (
                <div className="stack stack--tight">
                  <span>{ADJUSTMENT_REASON_LABELS[a.reason] ?? a.reason}</span>
                  {a.note && <p className="text-small text-muted">{a.note}</p>}
                </div>
              ),
            },
            { id: 'by', header: 'By', cell: (a) => <code className="text-mono">{a.actorId}</code> },
          ]}
          rows={history.data?.rows ?? []}
          getRowLabel={(a) => `change of ${a.quantity}`}
          loading={history.isFetching}
          error={history.error}
          onRetry={() => history.refetch()}
          empty={<p className="text-muted">No changes recorded yet.</p>}
        />
        {history.data && history.data.total > HISTORY_LIMIT && (
          <Pagination label="History pages" page={page} limit={HISTORY_LIMIT} total={history.data.total} onPageChange={setPage} />
        )}
      </div>
    </Drawer>
  );
}
