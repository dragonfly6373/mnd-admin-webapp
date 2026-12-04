// The stall's payee account form (TASK-048, backend E07-T18 PayeeAccountRequest / PayeeAccountService).

/**
 * The store's own bank list (`payment/napas-banks.json`, ADR-060 D3): a payee write with a BIN outside it is `400`.
 * No route exposes it, so it is copied here (ASSUMPTION, TASK-048): keep it equal to the store's list.
 */
export const PAYEE_BANKS = Object.freeze([
  { bin: '970422', shortName: 'MBBank' },
  { bin: '970436', shortName: 'Vietcombank' },
  { bin: '970415', shortName: 'VietinBank' },
  { bin: '970418', shortName: 'BIDV' },
  { bin: '970416', shortName: 'ACB' },
  { bin: '970407', shortName: 'Techcombank' },
  { bin: '970423', shortName: 'TPBank' },
  { bin: '970448', shortName: 'OCB' },
  { bin: '970432', shortName: 'VPBank' },
  { bin: '970425', shortName: 'ABBANK' },
  { bin: '970437', shortName: 'HDBank' },
  { bin: '970454', shortName: 'VietCapitalBank' },
  { bin: '970429', shortName: 'SCB' },
  { bin: '970441', shortName: 'VIB' },
  { bin: '970443', shortName: 'SHB' },
  { bin: '970431', shortName: 'Eximbank' },
  { bin: '970426', shortName: 'MSB' },
  { bin: '970403', shortName: 'Sacombank' },
  { bin: '970405', shortName: 'Agribank' },
  { bin: '970414', shortName: 'OceanBank' },
]);

export const ACCOUNT_NUMBER_MAX = 19;
export const ACCOUNT_NAME_MAX = 50;
const ACCOUNT_NUMBER = /^[0-9A-Za-z]{1,19}$/;
const ACCOUNT_NAME = /^[A-Z]+( [A-Z]+)*$/;

/** Upper case, no diacritics (`đ` is `D`), single spaces: how VietQR shows a holder name. */
export function normalizeHolderName(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export const emptyDraft = () => ({ bankBin: '', accountNumber: '', accountName: '' });

/** The form's starting values from the saved account (`null` = none saved yet). */
export function draftFrom(account) {
  return account ? { bankBin: account.bankBin ?? '', accountNumber: account.accountNumber ?? '', accountName: account.accountName ?? '' } : emptyDraft();
}

/** What is sent: the account number as typed (trimmed), the holder name normalized. */
export function bodyFrom(draft) {
  return { bankBin: draft.bankBin, accountNumber: draft.accountNumber.trim(), accountName: normalizeHolderName(draft.accountName) };
}

/** Whether the draft would save what is already saved (a save spends a step-up proof even then). */
export function sameAsSaved(draft, account) {
  const saved = bodyFrom(draftFrom(account));
  const next = bodyFrom(draft);
  return saved.bankBin === next.bankBin && saved.accountNumber === next.accountNumber && saved.accountName === next.accountName;
}

/** Checks mirroring the store's; the store is the judge. Returns `{ field: message }`, empty when sendable. */
export function checkDraft(draft) {
  const errors = {};
  const body = bodyFrom(draft);
  if (!body.bankBin) errors.bankBin = 'Choose the bank.';
  if (!body.accountNumber) errors.accountNumber = 'Enter the account number.';
  else if (!ACCOUNT_NUMBER.test(body.accountNumber)) errors.accountNumber = `Use letters and digits only, up to ${ACCOUNT_NUMBER_MAX} characters.`;
  if (!body.accountName) errors.accountName = 'Enter the account holder name.';
  else if (body.accountName.length > ACCOUNT_NAME_MAX) errors.accountName = `Use at most ${ACCOUNT_NAME_MAX} characters.`;
  else if (!ACCOUNT_NAME.test(body.accountName)) errors.accountName = 'Use letters and spaces only.';
  return errors;
}

/** The bank picker options; a saved bank that is no longer on the list stays selectable so the form can show it. */
export function bankOptions(account) {
  const options = PAYEE_BANKS.map((b) => ({ value: b.bin, label: `${b.shortName} (${b.bin})` }));
  if (account?.bankBin && !PAYEE_BANKS.some((b) => b.bin === account.bankBin)) {
    options.push({ value: account.bankBin, label: `${account.bankName || 'Saved bank'} (${account.bankBin})` });
  }
  return [{ value: '', label: 'Choose a bank' }, ...options];
}
