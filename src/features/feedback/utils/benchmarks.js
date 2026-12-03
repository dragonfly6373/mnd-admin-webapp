// Display helpers for benchmarks (TASK-029, backend E16-T19). Scores are decimals as strings or numbers; show them as
// received (two decimals at most), never recompute them.

export const METRIC = Object.freeze({
  nps: { label: 'NPS', unit: 'points' },
  csat: { label: 'CSAT', unit: '% satisfied' },
  ces: { label: 'Effort score', unit: 'average' },
  rating: { label: 'Rating', unit: 'average' },
});

export const MIN_OWN_RESPONSES = 20;

export const metricName = (metric) => METRIC[metric]?.label ?? metric;

/** A score for a table cell: `—` when absent. */
export function scoreText(value) {
  if (value === null || value === undefined || value === '') return '—';
  const n = Number(value);
  return Number.isFinite(n) ? String(Math.round(n * 100) / 100) : String(value);
}

/** The first day of a month (`2026-10-01`) as `2026-10`. */
export const monthText = (periodMonth) => String(periodMonth ?? '').slice(0, 7);

/** Where the store stands against the percentiles: `below`, `middle`, `above`, or `null` when it has no score. */
export function standing(month) {
  const own = Number(month.storeScore);
  const { p25, p50, p75 } = month.percentiles ?? {};
  if (month.storeScore === null || month.storeScore === undefined || !Number.isFinite(own)) return null;
  if (own < Number(p25)) return 'below';
  if (own > Number(p75)) return 'above';
  return Number(p50) <= own ? 'middle-high' : 'middle-low';
}

export const STANDING_TEXT = Object.freeze({
  below: 'Below the lower quarter',
  'middle-low': 'In the middle half, under the median',
  'middle-high': 'In the middle half, at or above the median',
  above: 'In the top quarter',
});

/** A benchmark key is free text (the backend has no registry); trim it and refuse blank or over-long values. */
export function validateKey(key) {
  const trimmed = key.trim();
  if (!trimmed) return 'Enter a benchmark key.';
  if (trimmed.length > 100) return 'Use at most 100 characters.';
  return null;
}
