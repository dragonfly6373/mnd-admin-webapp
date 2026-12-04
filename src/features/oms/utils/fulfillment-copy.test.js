import { describe, expect, it } from 'vitest';
import { capturesCod, checkReason, codeFor, FulfillmentCodes, lastChange, nextSteps, REASON_MAX, SELF_DELIVERY_PROVIDER } from './fulfillment-copy.js';

const { WAREHOUSE, SELF_DELIVERY, RISK_CLEARANCE } = FulfillmentCodes;
const f = (status, providerId = 'ghtk', extra = {}) => ({ id: 'ful_1', status, providerId, hasDeliveryAddress: true, ...extra });

describe('fulfillment steps', () => {
  it('offers only what the backend accepts in each status', () => {
    const all = [WAREHOUSE, SELF_DELIVERY, RISK_CLEARANCE];
    expect(nextSteps(f('PLANNED'), all).allowed).toEqual(['pack', 'cancel']);
    expect(nextSteps(f('PACKED'), all).allowed).toEqual(['ship', 'cancel']);
    expect(nextSteps(f('SHIPPED'), all).allowed).toEqual(['deliver']); // a shipped fulfillment cannot be canceled
    expect(nextSteps(f('AWAITING_RISK_CLEARANCE'), all).allowed).toEqual(['clear', 'cancel']);
    expect(nextSteps(f('DELIVERED'), all)).toEqual({ allowed: [], missing: [] });
    expect(nextSteps(f('CANCELED'), all)).toEqual({ allowed: [], missing: [] });
  });

  it('ship and deliver need self_delivery for SELF_DELIVERY and warehouse otherwise; missing steps name the code', () => {
    expect(codeFor('ship', f('PACKED', SELF_DELIVERY_PROVIDER))).toBe(SELF_DELIVERY);
    expect(codeFor('deliver', f('SHIPPED'))).toBe(WAREHOUSE);
    expect(codeFor('cancel', f('PACKED', SELF_DELIVERY_PROVIDER))).toBe(WAREHOUSE);
    // A driver ships (or hands over) their own delivery but cannot cancel it.
    expect(nextSteps(f('PACKED', SELF_DELIVERY_PROVIDER), [SELF_DELIVERY])).toEqual({ allowed: ['ship'], missing: [{ action: 'cancel', code: WAREHOUSE }] });
    // Warehouse staff cannot ship or hand over a self-delivery.
    expect(nextSteps(f('PACKED', SELF_DELIVERY_PROVIDER), [WAREHOUSE])).toEqual({
      allowed: ['cancel'],
      missing: [
        { action: 'ship', code: SELF_DELIVERY },
      ],
    });
    expect(nextSteps(f('AWAITING_RISK_CLEARANCE'), [WAREHOUSE]).missing).toEqual([{ action: 'clear', code: RISK_CLEARANCE }]);
  });

  it('Ship or Hand over, by hasDeliveryAddress (store answer 2026-12-04); COD may be captured', () => {
    const delivery = f('PACKED', SELF_DELIVERY_PROVIDER, { hasDeliveryAddress: true });
    const pickup = f('PACKED', SELF_DELIVERY_PROVIDER, { hasDeliveryAddress: false });
    expect(codeFor('handoff', pickup)).toBe(SELF_DELIVERY);
    expect(nextSteps(delivery, [SELF_DELIVERY]).allowed).toEqual(['ship']); // has an address: no hand over
    expect(nextSteps(pickup, [SELF_DELIVERY]).allowed).toEqual(['handoff']); // no address: no ship
    expect(nextSteps(pickup, [WAREHOUSE]).missing).toEqual([{ action: 'handoff', code: SELF_DELIVERY }]); // named, not hidden
    expect(nextSteps(f('PACKED', SELF_DELIVERY_PROVIDER, { hasDeliveryAddress: undefined }), [SELF_DELIVERY]).allowed).toEqual(['ship']);
    expect(nextSteps(f('PACKED'), [WAREHOUSE, SELF_DELIVERY]).allowed).toEqual(['ship', 'cancel']); // a carrier: never
    expect(nextSteps(f('PLANNED', SELF_DELIVERY_PROVIDER), [WAREHOUSE, SELF_DELIVERY]).allowed).toEqual(['pack', 'cancel']); // not packed yet (OP2)
    expect(capturesCod('handoff', pickup)).toBe(true);
    expect(capturesCod('deliver', f('SHIPPED', SELF_DELIVERY_PROVIDER))).toBe(true);
    expect(capturesCod('deliver', f('SHIPPED'))).toBe(false); // the carrier path captures on its own events
    expect(capturesCod('ship', delivery)).toBe(false);
  });

  it('the last change is the latest timestamp; a reason is trimmed and bounded', () => {
    expect(lastChange(f('SHIPPED', 'x', { packedAt: '2026-11-27T08:00:00Z', shippedAt: '2026-11-27T09:00:00Z' }))).toBe('2026-11-27T09:00:00Z');
    expect(lastChange(f('PLANNED'))).toBeNull();
    expect(checkReason('  checked the ID  ')).toEqual({ reason: 'checked the ID' });
    expect(checkReason('   ').error).toBeTruthy();
    expect(checkReason('x'.repeat(REASON_MAX + 1)).error).toBe(`Use at most ${REASON_MAX} characters.`);
  });
});
