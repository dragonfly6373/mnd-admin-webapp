import { useState } from 'react';
import { Link } from 'react-router';
import { Badge, DataTable, QuantityText } from '@common/components/ui';
import { AdjustmentHistoryDrawer, AdjustStockDialog, IncomingDialog } from './StockDialogs.jsx';

const qty = (value) => <QuantityText value={Number(value)} />;

/**
 * Stock levels with their actions (adjust, incoming, history). `show`: 'item' lists one item's locations,
 * 'location' lists one location's items. `locationName(id)` names locations. Reserved counts every store's holds.
 */
export function LevelsTable({ storeId, caption, levels, show, locationName, canManage, loading, error, onRetry, empty }) {
  const [action, setAction] = useState(null); // { kind: 'adjust'|'incoming'|'history', id }
  const level = action && levels.find((l) => l.id === action.id);
  const name = level ? locationName(level.locationId) : '';

  const nameColumn =
    show === 'item'
      ? { id: 'location', header: 'Location', rowHeader: true, cell: (l) => locationName(l.locationId) }
      : {
          id: 'item',
          header: 'Item',
          rowHeader: true,
          cell: (l) => (
            <div className="stack stack--tight">
              <Link to={`/inventory/items/${encodeURIComponent(l.inventoryItemId)}`}>{l.sku || l.title || l.inventoryItemId}</Link>
              {l.sku && l.title && <p className="text-small text-muted">{l.title}</p>}
            </div>
          ),
        };

  return (
    <>
      <DataTable
        caption={caption}
        columns={[
          nameColumn,
          { id: 'stocked', header: 'In stock', align: 'end', cell: (l) => qty(l.stockedQuantity) },
          { id: 'reserved', header: 'Reserved', align: 'end', cell: (l) => qty(l.reservedQuantity) },
          {
            id: 'available',
            header: 'Available',
            align: 'end',
            cell: (l) => (
              <span className="inline">
                {qty(l.availableQuantity)}
                {l.overcommitted && <Badge tone="danger">Over-reserved</Badge>}
              </span>
            ),
          },
          { id: 'incoming', header: 'Incoming', align: 'end', cell: (l) => qty(l.incomingQuantity) },
        ]}
        rows={levels}
        getRowLabel={(l) => (show === 'item' ? `stock at ${locationName(l.locationId)}` : `stock of ${l.sku || l.title || l.inventoryItemId}`)}
        loading={loading}
        error={error}
        onRetry={onRetry}
        rowActions={(l) => [
          ...(canManage
            ? [
                { id: 'adjust', label: 'Adjust stock', icon: 'plus-minus-variant', onSelect: () => setAction({ kind: 'adjust', id: l.id }) },
                { id: 'incoming', label: 'Set incoming', icon: 'pencil-outline', onSelect: () => setAction({ kind: 'incoming', id: l.id }) },
              ]
            : []),
          { id: 'history', label: 'Stock history', icon: 'history', onSelect: () => setAction({ kind: 'history', id: l.id }) },
        ]}
        empty={empty}
      />
      {level && action.kind === 'adjust' && <AdjustStockDialog key={level.id} storeId={storeId} level={level} locationName={name} onClose={() => setAction(null)} />}
      {level && action.kind === 'incoming' && <IncomingDialog key={level.id} storeId={storeId} level={level} locationName={name} onClose={() => setAction(null)} />}
      {level && action.kind === 'history' && <AdjustmentHistoryDrawer storeId={storeId} level={level} locationName={name} onClose={() => setAction(null)} />}
    </>
  );
}
