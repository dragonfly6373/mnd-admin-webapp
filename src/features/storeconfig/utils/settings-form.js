// Store settings form (TASK-009): the editable draft, the PATCH body it produces, and client-side checks.
// The backend (E03-T10) only adds currencies and locales and only sets defaults: nothing can be removed or cleared,
// except the reservation expiry, which can return to the global default.
// Currency codes follow backend ADR-065: sent and compared in canonical upper case through `normalizeCurrencyCode`.
import { normalizeCurrencyCode, sameCurrency } from '@common/utils/money.js';

export const ReservationMode = Object.freeze({ DEFAULT: 'default', CUSTOM: 'custom' });

const MAX_ADDED = 20; // backend @Size(max = 20) on addCurrencies and addLocales

/** Splits "usd, EUR  vnd" into distinct entries, keeping the order typed. */
export function parseList(text, { upperCase = false } = {}) {
  const items = (text ?? '')
    .split(/[\s,;]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => (upperCase ? item.toUpperCase() : item));
  return [...new Set(items)];
}

/** The store's currency codes, canonical (backend values already are; this keeps a legacy row from being re-sent). */
const supportedCodes = (settings) => settings.supportedCurrencies.map((c) => normalizeCurrencyCode(c.code) ?? c.code);

/** Typed entries that are not three-letter codes, as typed (the backend refuses them with `invalidCurrencyCode`). */
export const malformedCurrencies = (text) => parseList(text).filter((code) => normalizeCurrencyCode(code) === null);

/** The form's starting state for a settings read. */
export function toDraft(settings) {
  const minutes = settings.reservationExpiryMinutes;
  return {
    addCurrencies: '',
    addLocales: '',
    defaultCurrencyCode: normalizeCurrencyCode(settings.defaultCurrencyCode) ?? settings.defaultCurrencyCode ?? '',
    defaultRegionId: settings.defaultRegionId ?? '',
    defaultSalesChannelId: settings.defaultSalesChannelId ?? '',
    defaultLocationId: settings.defaultLocationId ?? '',
    reservationMode: minutes == null ? ReservationMode.DEFAULT : ReservationMode.CUSTOM,
    reservationMinutes: minutes == null ? '' : String(minutes),
  };
}

/** Currencies the store will support after the save: existing ones, then the well-formed ones being added. */
export function currencyOptions(settings, draft) {
  const added = parseList(draft.addCurrencies).map(normalizeCurrencyCode).filter(Boolean);
  return [...new Set([...supportedCodes(settings), ...added])];
}

/**
 * The PATCH body for the fields that changed, or null when nothing did. Only changed defaults are sent, so the
 * request carries no value the person did not touch.
 */
export function diffSettings(settings, draft) {
  const body = {};
  const existingCurrencies = new Set(supportedCodes(settings));
  const existingLocales = new Set(settings.supportedLocales);
  const addCurrencies = parseList(draft.addCurrencies, { upperCase: true }).filter((code) => !existingCurrencies.has(code));
  const addLocales = parseList(draft.addLocales).filter((locale) => !existingLocales.has(locale));
  if (addCurrencies.length) body.addCurrencies = addCurrencies;
  if (addLocales.length) body.addLocales = addLocales;

  if (draft.defaultCurrencyCode && !sameCurrency(draft.defaultCurrencyCode, settings.defaultCurrencyCode)) {
    body.defaultCurrencyCode = normalizeCurrencyCode(draft.defaultCurrencyCode) ?? draft.defaultCurrencyCode;
  }
  for (const key of ['defaultRegionId', 'defaultSalesChannelId', 'defaultLocationId']) {
    if (draft[key] && draft[key] !== (settings[key] ?? '')) body[key] = draft[key];
  }

  const current = settings.reservationExpiryMinutes ?? null;
  if (draft.reservationMode === ReservationMode.DEFAULT) {
    if (current !== null) body.reservationExpiry = { minutes: null };
  } else {
    const minutes = Number(draft.reservationMinutes);
    if (draft.reservationMinutes !== '' && minutes !== current) body.reservationExpiry = { minutes };
  }
  return Object.keys(body).length ? body : null;
}

/**
 * Client-side checks that save a step-up code on an obviously invalid request. The backend still validates
 * everything (currency and locale codes, the region's currency, the location's link to the channel).
 * @returns {Record<string, string>} field -> message; empty when valid
 */
export function validateDraft(draft) {
  const errors = {};
  // The backend checks codes only after the step-up (StoreSettingsService.update), so a malformed one would cost a
  // phone code before its 400. Refuse it here.
  const malformed = malformedCurrencies(draft.addCurrencies);
  if (parseList(draft.addCurrencies).length > MAX_ADDED) errors.addCurrencies = `Add at most ${MAX_ADDED} currencies at a time.`;
  else if (malformed.length) errors.addCurrencies = `Use three-letter codes, such as USD. Check: ${malformed.join(', ')}.`;
  if (parseList(draft.addLocales).length > MAX_ADDED) errors.addLocales = `Add at most ${MAX_ADDED} locales at a time.`;
  if (draft.reservationMode === ReservationMode.CUSTOM) {
    const minutes = Number(draft.reservationMinutes);
    if (draft.reservationMinutes === '' || !Number.isInteger(minutes) || minutes < 1) {
      errors.reservationMinutes = 'Enter a whole number of minutes, 1 or more.';
    }
  }
  return errors;
}

/** Backend field paths ("addCurrencies[0]", "reservationExpiry.minutes") -> the form field that shows them. */
export function formFieldFor(path) {
  if (path.startsWith('reservationExpiry')) return 'reservationMinutes';
  return path.split(/[[.]/)[0];
}

/** What the incomplete flag means, in words: the defaults checkout needs that are missing. */
export function missingDefaults(settings) {
  return [
    !settings.defaultCurrencyCode && 'a default currency',
    !settings.defaultRegionId && 'a default region',
    !settings.defaultSalesChannelId && 'a default sales channel',
  ].filter(Boolean);
}

/**
 * The default location must be an active stock-location link of the resulting default channel (backend E03-T11 OD3,
 * D4). Checked only when the channel list is known; returns a message for `defaultLocationId`, or null.
 */
export function checkDefaultLocation(settings, draft, channels) {
  const channel = channels?.find((c) => c.id === draft.defaultSalesChannelId);
  if (!channel) return null;
  const channelChanged = draft.defaultSalesChannelId !== (settings.defaultSalesChannelId ?? '');
  if (draft.defaultLocationId) {
    if (!channel.stockLocationIds.includes(draft.defaultLocationId)) return 'Choose a stock location linked to this sales channel.';
    return null;
  }
  // No location chosen: fine unless the store already has one, which the new channel would have to serve.
  if (channelChanged && settings.defaultLocationId) return 'Choose a stock location linked to the new sales channel.';
  return null;
}
