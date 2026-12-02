// Pure helpers that turn survey result numbers into text (TASK-029 slice 2). Suppressed numbers are never shown.
import { QUESTION_TYPE } from './survey-copy.js';

export const GROUP_BY_OPTIONS = [
  { value: '', label: 'No breakdown' },
  { value: 'channel', label: 'Channel' },
  { value: 'gender', label: 'Gender' },
  { value: 'ageBand', label: 'Age band' },
  { value: 'city', label: 'City' },
  { value: 'religion', label: 'Religion' },
];
export const INTERVAL_OPTIONS = [
  { value: '', label: 'No trend' },
  { value: 'week', label: 'By week' },
  { value: 'month', label: 'By month' },
];

export const SUPPRESSED_TEXT = 'Hidden: too few answers';

/** The headline number of one question, as text. */
export function headline(q) {
  if (q.suppressed) return SUPPRESSED_TEXT;
  switch (q.type) {
    case 'nps': return q.nps == null ? '—' : `NPS ${q.nps}`;
    case 'csat': return q.csat == null ? '—' : `${q.csat}% satisfied`;
    case 'ces':
    case 'rating': return q.mean == null ? '—' : `Mean ${Number(q.mean).toFixed(2)}`;
    case 'text': return `${q.textAnswers ?? 0} text answers`;
    default: return q.answered == null ? '—' : `${q.answered} answers`;
  }
}

/** A distribution as `value: count` pairs (hidden cells say so). */
export function distributionText(distribution) {
  if (!distribution?.length) return '';
  return distribution.map((b) => `${b.value}: ${b.suppressed || b.count == null ? 'hidden' : b.count}`).join(' · ');
}

/** The question label for a result key, from the survey's current version when known. */
export function labelFor(version, key) {
  const q = version?.questions?.find((item) => item.key === key);
  if (!q) return key;
  const label = q.label?.[version.defaultLocale] ?? Object.values(q.label ?? {})[0];
  return label || key;
}

export function typeName(type) {
  return QUESTION_TYPE[type] ?? type;
}

/** Query for the results read: only filled filters, `includeFlagged=false` only when switched off. */
export function resultsParams({ version, from, to, includeFlagged, groupBy, interval, compareVersion }) {
  return {
    version: version || undefined,
    from: from || undefined,
    to: to || undefined,
    includeFlagged: includeFlagged ? undefined : false,
    groupBy: groupBy || undefined,
    interval: interval || undefined,
    compareVersion: compareVersion || undefined,
  };
}
