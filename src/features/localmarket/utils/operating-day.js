// Operating calendar and fee ledger wording and checks (TASK-031 slice 2; backend E19-T06, E19-T07).
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const DAY_FEE_STATUS = {
  SCHEDULED: { tone: 'info', label: 'Scheduled' },
  PAID: { tone: 'success', label: 'Fee paid' },
  UNPAID: { tone: 'danger', label: 'Fee unpaid' },
  WAIVED: { tone: 'neutral', label: 'Fee waived' },
};

export const ENTRY_TYPE = { TOP_UP: 'Top-up', DAILY_FEE: 'Daily fee', ADJUSTMENT: 'Adjustment' };
export const entryTypeLabel = (type) => ENTRY_TYPE[type] ?? type;

export const timeOf = (value) => (typeof value === 'string' ? value.slice(0, 5) : '');

/** Checks one day and builds the `PUT` call (`{ date, opening, closing }`); the backend still decides the date window. */
export function checkOperatingDay(f) {
  const errors = {};
  if (!DATE.test(f.date)) errors.date = 'Enter the date.';
  if (!TIME.test(f.opening)) errors.opening = 'Enter the opening time.';
  if (!TIME.test(f.closing)) errors.closing = 'Enter the closing time.';
  else if (!errors.opening && f.closing <= f.opening) errors.closing = 'The closing time must be after the opening time.';
  if (Object.keys(errors).length) return { errors };
  return { body: { date: f.date, opening: f.opening, closing: f.closing } };
}

/** Only a scheduled day can be changed or removed (the fee job settles the rest). */
export const canChangeDay = (day) => day.feeStatus === 'SCHEDULED';
