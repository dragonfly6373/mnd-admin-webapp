import { describe, expect, it } from 'vitest';
import {
  checkDefaultLocation,
  currencyOptions,
  diffSettings,
  formFieldFor,
  malformedCurrencies,
  missingDefaults,
  parseList,
  ReservationMode,
  toDraft,
  validateDraft,
} from './settings-form.js';

const SETTINGS = {
  storeId: 's1',
  name: 'Store S1',
  defaultCurrencyCode: 'VND',
  supportedCurrencies: [{ code: 'VND', precision: 0 }],
  supportedLocales: ['vi-VN'],
  defaultRegionId: 'reg_vn',
  defaultSalesChannelId: 'sc_web',
  defaultLocationId: 'loc_hn',
  reservationExpiryMinutes: 15,
  incomplete: false,
};
const draft = (changes = {}) => ({ ...toDraft(SETTINGS), ...changes });
const CHANNELS = [
  { id: 'sc_web', name: 'Web', disabled: false, stockLocationIds: ['loc_hn', 'loc_sg'] },
  { id: 'sc_pos', name: 'POS', disabled: false, stockLocationIds: ['loc_sg'] },
];

describe('store settings form', () => {
  it('parses typed lists: separators, blanks, duplicates, optional upper case', () => {
    expect(parseList(' usd, eur;usd  gbp ,', { upperCase: true })).toEqual(['USD', 'EUR', 'GBP']);
    expect(parseList('en-US, vi-VN')).toEqual(['en-US', 'vi-VN']);
    expect(parseList('')).toEqual([]);
  });

  it('starts from the settings; a missing expiry means the global default', () => {
    expect(toDraft(SETTINGS)).toMatchObject({ defaultCurrencyCode: 'VND', reservationMode: ReservationMode.CUSTOM, reservationMinutes: '15' });
    expect(toDraft({ ...SETTINGS, reservationExpiryMinutes: null, defaultRegionId: null })).toMatchObject({
      reservationMode: ReservationMode.DEFAULT,
      reservationMinutes: '',
      defaultRegionId: '',
    });
  });

  it('an untouched form has nothing to send', () => {
    expect(diffSettings(SETTINGS, draft())).toBeNull();
  });

  it('sends only what changed, and skips currencies and locales the store already has', () => {
    const body = diffSettings(SETTINGS, draft({ addCurrencies: 'usd, vnd', addLocales: 'vi-VN en-US', defaultCurrencyCode: 'USD', reservationMinutes: '30' }));
    expect(body).toEqual({ addCurrencies: ['USD'], addLocales: ['en-US'], defaultCurrencyCode: 'USD', reservationExpiry: { minutes: 30 } });
  });

  it('switching to the global default clears the expiry; it is not sent when already default', () => {
    expect(diffSettings(SETTINGS, draft({ reservationMode: ReservationMode.DEFAULT }))).toEqual({ reservationExpiry: { minutes: null } });
    const none = { ...SETTINGS, reservationExpiryMinutes: null };
    expect(diffSettings(none, { ...toDraft(none), reservationMode: ReservationMode.DEFAULT })).toBeNull();
  });

  it('offers existing and newly typed currencies as the default', () => {
    expect(currencyOptions(SETTINGS, draft({ addCurrencies: 'usd vnd' }))).toEqual(['VND', 'USD']);
  });

  it('works in canonical upper-case codes (backend ADR-065, TASK-025)', () => {
    // A malformed entry is never offered as the default.
    expect(currencyOptions(SETTINGS, draft({ addCurrencies: 'usd, vn, v1d' }))).toEqual(['VND', 'USD']);
    expect(malformedCurrencies(' usd, vn ;vndd v1d eur')).toEqual(['vn', 'vndd', 'v1d']);
    // A legacy lower-case row (before backend V063) is the same currency: not added again, not a changed default.
    const legacy = { ...SETTINGS, defaultCurrencyCode: 'vnd', supportedCurrencies: [{ code: 'vnd', precision: 0 }] };
    expect(toDraft(legacy).defaultCurrencyCode).toBe('VND');
    expect(diffSettings(legacy, { ...toDraft(legacy), addCurrencies: 'VND' })).toBeNull();
    expect(diffSettings(legacy, { ...toDraft(legacy), defaultCurrencyCode: 'vnd' })).toBeNull();
    expect(diffSettings(SETTINGS, draft({ addCurrencies: 'usd', defaultCurrencyCode: 'usd' }))).toEqual({ addCurrencies: ['USD'], defaultCurrencyCode: 'USD' });
  });

  it('checks the expiry and the backend limit of 20 additions before asking for verification', () => {
    expect(validateDraft(draft())).toEqual({});
    expect(validateDraft(draft({ reservationMinutes: '0' }))).toHaveProperty('reservationMinutes');
    expect(validateDraft(draft({ reservationMinutes: '2.5' }))).toHaveProperty('reservationMinutes');
    expect(validateDraft(draft({ reservationMode: ReservationMode.DEFAULT, reservationMinutes: '' }))).toEqual({});
    const many = Array.from({ length: 21 }, (_, i) => `C${i}`).join(',');
    expect(validateDraft(draft({ addCurrencies: many }))).toHaveProperty('addCurrencies');
  });

  it('refuses malformed currency codes before verification, since the backend checks them after the step-up', () => {
    expect(validateDraft(draft({ addCurrencies: 'usd, EUR' }))).toEqual({});
    expect(validateDraft(draft({ addCurrencies: 'usd, vn, v1d' }))).toEqual({ addCurrencies: 'Use three-letter codes, such as USD. Check: vn, v1d.' });
  });

  it('the default location must be linked to the resulting default channel', () => {
    expect(checkDefaultLocation(SETTINGS, draft(), CHANNELS)).toBeNull();
    // A new channel that does not serve the current location needs one of its own.
    expect(checkDefaultLocation(SETTINGS, draft({ defaultSalesChannelId: 'sc_pos', defaultLocationId: '' }), CHANNELS)).toMatch(/new sales channel/);
    expect(checkDefaultLocation(SETTINGS, draft({ defaultSalesChannelId: 'sc_pos', defaultLocationId: 'loc_sg' }), CHANNELS)).toBeNull();
    expect(checkDefaultLocation(SETTINGS, draft({ defaultLocationId: 'loc_other' }), CHANNELS)).toMatch(/linked/);
    // Unknown channels (list not loaded) are left to the backend.
    expect(checkDefaultLocation(SETTINGS, draft({ defaultLocationId: 'loc_other' }), undefined)).toBeNull();
  });

  it('maps backend field paths to form fields, and names the missing defaults', () => {
    expect(formFieldFor('addCurrencies[0]')).toBe('addCurrencies');
    expect(formFieldFor('reservationExpiry.minutes')).toBe('reservationMinutes');
    expect(formFieldFor('defaultRegionId')).toBe('defaultRegionId');
    expect(missingDefaults({ ...SETTINGS, defaultCurrencyCode: null, defaultSalesChannelId: null })).toEqual(['a default currency', 'a default sales channel']);
  });
});
