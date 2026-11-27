// Store kind (TASK-026, backend E03-T15): `kind` on GET /stores/{storeId} is `standard` or `market_stall`, never
// null. A market stall's store codes do not reach shared resources (backend ADR-047 D4), but a platform code still
// does, so screens decide from the kind AND the platform grants. The kind is a rendering hint; the backend decides.
export const StoreKind = Object.freeze({ STANDARD: 'standard', MARKET_STALL: 'market_stall' });

/**
 * The kind to render for a summary's `kind`: `market_stall` only for that exact value, `standard` for any other
 * value (a future kind renders as standard, E03-T15 OD3), and `null` while there is no summary to read.
 */
export function storeKindOf(summary) {
  if (!summary) return null;
  return summary.kind === StoreKind.MARKET_STALL ? StoreKind.MARKET_STALL : StoreKind.STANDARD;
}
