import { describe, expect, it } from 'vitest';
import { bankOptions, bodyFrom, checkDraft, draftFrom, normalizeHolderName, PAYEE_BANKS, sameAsSaved } from './payee-form.js';

describe('holder name', () => {
  it('is upper case without diacritics, with đ as D and single spaces', () => {
    expect(normalizeHolderName('  Nguyễn  Văn Đức ')).toBe('NGUYEN VAN DUC');
    expect(normalizeHolderName('đặng thị Hồng')).toBe('DANG THI HONG');
    expect(normalizeHolderName(null)).toBe('');
  });
});

describe('payee draft', () => {
  const ok = { bankBin: '970436', accountNumber: 'ab12', accountName: 'Trần Thị B' };
  it('sends the normalized name and the trimmed number', () => {
    expect(bodyFrom({ ...ok, accountNumber: ' ab12 ' })).toEqual({ bankBin: '970436', accountNumber: 'ab12', accountName: 'TRAN THI B' });
  });
  it('accepts letters and digits only (1-19) and a name of letters and spaces (1-50)', () => {
    expect(checkDraft(ok)).toEqual({});
    expect(checkDraft({ ...ok, accountNumber: '12 34' }).accountNumber).toMatch(/letters and digits only/);
    expect(checkDraft({ ...ok, accountNumber: '1'.repeat(20) }).accountNumber).toBeTruthy();
    expect(checkDraft({ ...ok, accountName: 'A'.repeat(51) }).accountName).toMatch(/at most 50/);
    expect(checkDraft({ ...ok, accountName: 'A. B' }).accountName).toMatch(/letters and spaces only/);
    expect(Object.keys(checkDraft({ bankBin: '', accountNumber: '', accountName: '' }))).toEqual(['bankBin', 'accountNumber', 'accountName']);
  });
  it('is unchanged when only the typing of the name differs', () => {
    const account = { bankBin: '970436', bankName: 'Vietcombank', accountNumber: 'ab12', accountName: 'TRAN THI B' };
    expect(sameAsSaved(draftFrom(account), account)).toBe(true);
    expect(sameAsSaved({ ...draftFrom(account), accountName: 'Trần thị b' }, account)).toBe(true);
    expect(sameAsSaved({ ...draftFrom(account), accountNumber: 'ab13' }, account)).toBe(false);
    expect(sameAsSaved(draftFrom(null), null)).toBe(true);
  });
  it('lists the store bank list and keeps a saved bank that fell off it', () => {
    expect(PAYEE_BANKS).toHaveLength(20);
    expect(new Set(PAYEE_BANKS.map((b) => b.bin)).size).toBe(20);
    expect(bankOptions(null)).toHaveLength(21);
    const options = bankOptions({ bankBin: '970999', bankName: 'Old Bank' });
    expect(options.at(-1)).toEqual({ value: '970999', label: 'Old Bank (970999)' });
  });
});
