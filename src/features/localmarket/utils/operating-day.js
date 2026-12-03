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

/** Stall fees are whole VND (backend E19-T07: `FeeTopUpRequest`, `FeeAdjustmentRequest`, `StallFeeSettingsRequest`). */
export const FEE_CURRENCY = 'VND';

const WHOLE = /^\d{1,12}$/;
const SIGNED_WHOLE = /^-?\d{1,12}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Checks a top-up (`{ amount, bankReference, transferredOn }` as typed) and builds the body. */
export function checkTopUp(f) {
  const errors = {};
  const amount = f.amount.trim();
  if (!WHOLE.test(amount) || Number(amount) < 1) errors.amount = 'Enter a whole amount in VND, above 0.';
  const reference = f.bankReference.trim();
  if (!reference) errors.bankReference = 'Enter the bank reference.';
  else if (reference.length > 100) errors.bankReference = 'Use at most 100 characters.';
  if (!DAY.test(f.transferredOn)) errors.transferredOn = 'Enter the date of the transfer.';
  return Object.keys(errors).length ? { errors } : { body: { amount: Number(amount), bankReference: reference, transferredOn: f.transferredOn } };
}

/** Checks an adjustment: a signed whole VND amount that is not 0, with a reason. */
export function checkAdjustment(f) {
  const errors = {};
  const amount = f.amount.trim();
  if (!SIGNED_WHOLE.test(amount) || Number(amount) === 0) errors.amount = 'Enter a whole amount in VND, not 0 (negative takes money off).';
  const reason = f.reason.trim();
  if (!reason) errors.reason = 'Enter the reason.';
  else if (reason.length > 500) errors.reason = 'Use at most 500 characters.';
  return Object.keys(errors).length ? { errors } : { body: { amount: Number(amount), reason } };
}

/** The cluster default daily fee: whole VND, 0 or more, at most 12 digits (backend `@Digits(12, 0)`); never empty. */
export function checkClusterFee(text) {
  const value = text.trim();
  if (!/^\d{1,12}$/.test(value)) return { errors: { defaultDailyFee: 'Enter a whole amount in VND, 0 or more (0 waives the fee).' } };
  return { defaultDailyFee: Number(value) };
}

/** Checks the daily fee override: whole VND, 0 or more; empty clears it (the cluster default applies again). */
export function checkDailyFee(text) {
  const value = text.trim();
  if (!value) return { dailyFeeOverride: null };
  if (!WHOLE.test(value)) return { errors: { dailyFeeOverride: 'Enter a whole amount in VND, 0 or more, or leave empty.' } };
  return { dailyFeeOverride: Number(value) };
}
