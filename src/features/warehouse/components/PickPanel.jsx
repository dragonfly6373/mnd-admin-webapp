import { useState } from 'react';
import { isUnknownOutcome } from '@common/api/api-error.js';
import { Alert, Button, DataTable, EmptyState, QuantityText, TextInput, VisuallyHidden } from '@common/components/ui';
import { usePick } from '../hooks/useWarehouse.js';
import { checkPicked, describePickFailure, normalizeQuantity, pickBody, pickProgress, pickRows } from '../utils/pick.js';

const show = (value) => normalizeQuantity(String(value)) ?? String(value);
const name = (row) => row.item?.sku || row.item?.title || row.itemId;

/**
 * Pick progress of one fulfillment: the planned and picked quantity of every item, and (when `editable`) a field and
 * "Save" per item plus "Pick all". A save sends the absolute quantity, the quantity on screen as
 * `expectedPickedQuantity` and the fulfillment `version` as `If-Match` (TASK-057). A conflict never overwrites: the
 * drafts are dropped, the hook re-reads, and the newer server state is what stays on screen.
 */
export function PickPanel({ storeId, view, editable }) {
  const pick = usePick(storeId);
  const [drafts, setDrafts] = useState({});
  const [rowErrors, setRowErrors] = useState({});
  const [failure, setFailure] = useState(null);
  const rows = pickRows(view);
  const progress = pickProgress(view);
  const valueOf = (row) => drafts[row.id] ?? show(row.pickedQuantity);
  const busy = (row) => pick.isPending && pick.variables?.itemId === row.id;

  const save = (row, text) => {
    const checked = checkPicked(text, row.quantity);
    if (checked.error) {
      setRowErrors((e) => ({ ...e, [row.id]: checked.error }));
      return;
    }
    setRowErrors((e) => ({ ...e, [row.id]: undefined }));
    setFailure(null);
    pick.mutate(
      { fulfillmentId: view.fulfillment.id, itemId: row.id, body: pickBody(checked.quantity, row.pickedQuantity), version: view.version },
      {
        onSuccess: () => setDrafts((d) => ({ ...d, [row.id]: undefined })),
        onError: (error) => {
          const described = describePickFailure(error);
          if (described?.reload) setDrafts({});
          setFailure({ error, described });
        },
      },
    );
  };

  return (
    <div className="stack">
      <p className="text-muted" aria-live="polite">
        {progress.complete ? 'Every item is picked.' : `${progress.done} of ${progress.items} items fully picked.`}
      </p>
      {failure?.described && (
        <Alert tone={failure.described.tone} title={failure.described.title} live="assertive">
          {failure.described.body}
        </Alert>
      )}
      {failure && !failure.described && isUnknownOutcome(failure.error) && (
        <Alert tone="danger" live="assertive" title="No answer from the server.">
          The pick may or may not have been saved. Save it again: the quantity is absolute, so saving twice is safe.
        </Alert>
      )}
      {failure && !failure.described && !isUnknownOutcome(failure.error) && (
        <Alert tone="danger" live="assertive" title="Not saved.">{failure.error?.message || 'The pick could not be saved.'}</Alert>
      )}
      <DataTable
        caption="Items to pick"
        columns={[
          {
            id: 'item',
            header: 'Item',
            rowHeader: true,
            cell: (r) => (
              <div className="stack stack--tight">
                <span>{r.item?.title || r.item?.sku || r.itemId}</span>
                {r.item?.sku && <p className="text-small text-muted">{r.item.sku}{r.item.barcode ? ` · ${r.item.barcode}` : ''}</p>}
              </div>
            ),
          },
          { id: 'planned', header: 'Planned', align: 'end', cell: (r) => <QuantityText value={Number(r.quantity)} /> },
          editable
            ? {
                id: 'picked',
                header: 'Picked',
                cell: (r) => (
                  <div className="inline">
                    <TextInput
                      label={<VisuallyHidden>Picked quantity for {name(r)}</VisuallyHidden>}
                      inputMode="decimal"
                      value={valueOf(r)}
                      onChange={(e) => setDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
                      error={rowErrors[r.id]}
                      disabled={busy(r)}
                    />
                    <Button onClick={() => save(r, valueOf(r))} pending={busy(r)} pendingLabel="Saving…" aria-label={`Save pick for ${name(r)}`}>Save</Button>
                    <Button onClick={() => save(r, String(r.quantity))} disabled={pick.isPending} aria-label={`Pick all of ${name(r)}`}>Pick all</Button>
                  </div>
                ),
              }
            : { id: 'picked', header: 'Picked', align: 'end', cell: (r) => <QuantityText value={Number(r.pickedQuantity)} /> },
        ]}
        rows={rows}
        getRowLabel={(r) => `item ${name(r)}`}
        empty={<EmptyState title="No items"><p className="text-muted">This fulfillment has no items to pick.</p></EmptyState>}
      />
    </div>
  );
}
