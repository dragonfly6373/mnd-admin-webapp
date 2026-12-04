import { Card, ErrorState, KeyValueList, LoadingState } from '@common/components/ui';
import { useRatingSummary } from '../hooks/useStoreSettings.js';
import { ratingView } from '../utils/rating-summary.js';

/**
 * The store's seller rating (TASK-050, backend E16-T07): average, count and the 1 to 5 distribution, read only. A
 * failed read shows its error inside the card and never blocks the settings.
 */
export function SellerRatingCard({ storeId }) {
  const summary = useRatingSummary(storeId);
  const view = summary.data ? ratingView(summary.data) : null;
  return (
    <Card title="Seller rating">
      {summary.isPending && <LoadingState label="Loading the seller rating…" />}
      {summary.error && <ErrorState error={summary.error} onRetry={() => summary.refetch()} />}
      {summary.data && !view && <p className="text-muted">The seller rating could not be read.</p>}
      {view && view.count === 0 && <p className="text-muted">No ratings yet. Buyers rate a store after an order, and only published ratings count.</p>}
      {view && view.count > 0 && (
        <>
          <p>
            <strong>{view.average}</strong> out of 5 from {view.count} {view.count === 1 ? 'rating' : 'ratings'}.
          </p>
          <KeyValueList
            items={view.rows.map((row) => ({
              term: `${row.score} ${row.score === '1' ? 'star' : 'stars'}`,
              value: (
                <>
                  <progress value={row.count} max={view.count} aria-label={`${row.score} star ratings: ${row.count} of ${view.count}`} />
                  <span className="text-small text-muted">{row.count}</span>
                </>
              ),
            }))}
          />
          <p className="field-help">Only published, non-withdrawn ratings count, by their overall score.</p>
        </>
      )}
    </Card>
  );
}
