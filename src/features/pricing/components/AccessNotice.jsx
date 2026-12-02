import { Alert } from '@common/components/ui';
import { STALL_RULE } from '../utils/pricing-copy.js';

/**
 * Shown instead of a pricing screen when the caller cannot use it. Reads need the write code too (backend E05-T11
 * Q2 = A), so no request is sent: the page explains which code is missing (shown, never hidden; RULES §8).
 * @param {{ what: string, code: string, platformCode: string, isMarketStall: boolean, hasCode: boolean }} props
 */
export function AccessNotice({ what, code, platformCode, isMarketStall, hasCode }) {
  return (
    <Alert tone="info" title={`${what} are not shown to you.`}>
      {isMarketStall && hasCode
        ? `${STALL_RULE} Ask the platform team (${platformCode}).`
        : `Viewing and changing ${what.toLowerCase()} needs the ${code} permission in this store, or ${platformCode}. Ask a store owner if you need it.`}
    </Alert>
  );
}
