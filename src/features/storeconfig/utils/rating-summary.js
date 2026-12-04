// The seller rating summary (TASK-050, backend E16-T07 `StoreRatingSummaryResponse`).

const SCORES = ['5', '4', '3', '2', '1'];

/**
 * Normalizes the backend answer for display: the count, the average as text with two decimals, and one row per score
 * (5 down to 1, a missing score is zero). `null` when the answer has no usable count.
 */
export function ratingView(summary) {
  const count = Number(summary?.ratingCount);
  if (!Number.isFinite(count) || count < 0) return null;
  const average = Number(summary?.averageRating);
  return {
    count,
    average: Number.isFinite(average) ? average.toFixed(2) : '0.00',
    rows: SCORES.map((score) => ({ score, count: Number(summary?.ratingCounts?.[score]) || 0 })),
  };
}
