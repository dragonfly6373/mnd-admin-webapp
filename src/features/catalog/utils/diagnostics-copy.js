// Wording for the variant sellability checks (TASK-045, store E04-T11: VariantDiagnosticsService). Codes and reasons are
// fixed by the store; an unknown one falls back to the raw code. Plain module.

/** What each check asks. `OK` with a reason is still a pass (`shippingProfile` / `noneLinked`). */
export const CHECKS = {
  productPublished: 'The product is published',
  variantActive: 'The variant is active',
  channelAvailable: 'The sales channel is available',
  variantInChannel: 'The product is in the sales channel',
  shippingProfile: 'Its shipping profile is active',
  stock: 'There is stock at the channel’s locations',
  inventoryLinked: 'Tracked stock is linked to inventory items',
  priceSetActive: 'The variant has an active price set',
  priceInRegion: 'There is one price in the region’s currency',
};

/** Why a check did not pass (or passed with a note). */
export const REASONS = {
  productNotPublished: 'The product is not published.',
  channelNotAvailable: 'The sales channel is disabled or does not exist.',
  notInChannel: 'The product is not offered in this sales channel.',
  noStockLocation: 'The channel has no stock location, and this variant’s stock is limited.',
  noStockAtChannelLocations: 'None of the channel’s locations has stock, and backorders are not allowed.',
  noneLinked: 'No shipping profile is linked, so none applies.',
  shippingProfileNotActive: 'The linked shipping profile is not active.',
  managedWithoutRequirement: 'The variant tracks inventory but has no inventory item linked.',
  noPriceSet: 'The variant has no price set. Add prices first.',
  priceSetNotActive: 'The variant’s price set is not active.',
  priceSetNotChecked: 'The price set check did not pass, so the price was not looked up.',
  regionNotFound: 'The region was not found.',
  multiplePrices: 'More than one price matches the region’s currency, so the price is ambiguous.',
  noPriceInRegionCurrency: 'There is no price in the region’s currency.',
  dependencyUnavailable: 'The part of the store that answers this check did not respond.',
};

/** The status as words (never colour alone). `UNAVAILABLE` is "could not be checked", not a failure. */
export const STATUS = {
  OK: { tone: 'success', label: 'Passed' },
  FAILED: { tone: 'danger', label: 'Failed' },
  UNAVAILABLE: { tone: 'warning', label: 'Could not be checked' },
};

export const checkLabel = (code) => CHECKS[code] ?? code;
export const reasonLabel = (reason) => (reason ? REASONS[reason] ?? reason : null);
export const statusOf = (status) => STATUS[status] ?? { tone: 'neutral', label: status };

/** The headline: sellable means every check passed; otherwise how many did not, and a reminder when a part was not asked. */
export function headline(result) {
  const failed = result.checks.filter((c) => c.status === 'FAILED').length;
  const unknown = result.checks.filter((c) => c.status === 'UNAVAILABLE').length;
  if (result.sellable) return { tone: 'success', title: 'Sellable', body: 'Every check that was run passed.' };
  const parts = [];
  if (failed) parts.push(`${failed} ${failed === 1 ? 'check failed' : 'checks failed'}`);
  if (unknown) parts.push(`${unknown} could not be checked`);
  return { tone: failed ? 'danger' : 'warning', title: 'Not sellable', body: `${parts.join(', ')}.` };
}

/** What was left out because no channel or region was chosen. */
export function skippedNote(result) {
  const parts = [];
  if (!result.channelId) parts.push('the channel, stock and shipping checks (choose a sales channel)');
  if (!result.regionId) parts.push('the price checks (choose a region)');
  return parts.length ? `Not run: ${parts.join(' and ')}.` : null;
}
