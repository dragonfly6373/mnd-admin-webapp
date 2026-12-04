import { useAccess } from '@features/iam';
import { useCurrentStore } from '@features/storeconfig';
import { Codes } from '../utils/pricing-copy.js';

/**
 * What the caller may do with shared pricing in the current store (rendering hints; the backend decides). Reads need
 * the write code (backend E05-T11 Q2 = A), and a market stall's store codes do not pass the stall guard, so a stall
 * needs the platform code (`stallBlocked` says the store code alone would be refused). While the store kind is still
 * loading (`kindPending`) the store code does not count yet, so a stall never sends a request it would be refused.
 */
export function usePricingAccess() {
  const { permissions, isMarketStall, kindPending } = useCurrentStore();
  const { grants } = useAccess();
  const has = (code) => permissions.includes(code);
  const allowed = (storeCode, platformCode) => (!kindPending && !isMarketStall && has(storeCode)) || grants.platform.has(platformCode);
  return {
    canManagePriceLists: allowed(Codes.PRICING_MANAGE, Codes.PLATFORM_PRICING_MANAGE),
    canManagePromotions: allowed(Codes.PROMOTION_MANAGE, Codes.PLATFORM_PROMOTION_MANAGE),
    hasPricingCode: has(Codes.PRICING_MANAGE),
    hasPromotionCode: has(Codes.PROMOTION_MANAGE),
    isMarketStall,
    kindPending,
  };
}
