// Date-range filters (TASK-011, reused by TASK-010): the URL keeps local days ('YYYY-MM-DD'); the backend takes
// instants, with an inclusive start and an exclusive end (RULES §9).

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const startOfLocalDay = (day) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/**
 * The date filter's local days ('YYYY-MM-DD') as the backend's instants: `createdFrom` is inclusive (start of the
 * first day) and `createdTo` exclusive (start of the day after the last), so a one-day range is valid. A range out of
 * order, or a malformed day, is not sent: the field reports it instead.
 * @returns {{ createdFrom?: string, createdTo?: string }}
 */
export function createdRange(from, to) {
  const validFrom = DAY.test(from ?? '') ? from : '';
  const validTo = DAY.test(to ?? '') ? to : '';
  if (validFrom && validTo && validFrom > validTo) return {};
  const range = {};
  if (validFrom) range.createdFrom = startOfLocalDay(validFrom).toISOString();
  if (validTo) {
    const next = startOfLocalDay(validTo);
    next.setDate(next.getDate() + 1);
    range.createdTo = next.toISOString();
  }
  return range;
}
