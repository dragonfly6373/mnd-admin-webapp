import { describe, expect, it } from 'vitest';
import { checkApproval, checkReason, diffProfile, fulfillmentLabel, hoursLabel, locationLabel, toProfileDraft, validateProfile } from './stall-form.js';

const STALL = {
  displayName: 'Bún riêu Cô Ba',
  buildingBlock: 'Block A2',
  unitLabel: null,
  offersSelfDelivery: true,
  offersPickup: false,
  defaultOpening: '06:00:00',
  defaultClosing: '21:00:00',
};

describe('approval checks (StallApprovalRequest)', () => {
  it('trims, and leaves out an empty fee override', () => {
    expect(checkApproval({ documentLast4: ' a1B2 ', stockLocationId: ' sloc_1 ', dailyFeeOverride: ' ' })).toEqual({
      body: { documentLast4: 'a1B2', stockLocationId: 'sloc_1' },
    });
    expect(checkApproval({ documentLast4: '0000', stockLocationId: 'x', dailyFeeOverride: '0' }).body.dailyFeeOverride).toBe('0');
  });

  it('rejects what the backend would', () => {
    const { errors } = checkApproval({ documentLast4: '12-4', stockLocationId: '', dailyFeeOverride: '1.5' });
    expect(Object.keys(errors)).toEqual(['documentLast4', 'stockLocationId', 'dailyFeeOverride']);
    expect(checkApproval({ documentLast4: '12345', stockLocationId: 'x'.repeat(256), dailyFeeOverride: '1234567890123' }).errors).toMatchObject({
      documentLast4: expect.any(String),
      stockLocationId: 'Use at most 255 characters.',
      dailyFeeOverride: expect.any(String),
    });
  });

  it('a reason is required and at most 500 characters', () => {
    expect(checkReason('  Blurry  ')).toEqual({ reason: 'Blurry' });
    expect(checkReason('   ').error).toBeTruthy();
    expect(checkReason('x'.repeat(501)).error).toBe('Use at most 500 characters.');
  });
});

describe('profile form (StallProfileUpdateRequest)', () => {
  it('labels', () => {
    expect(fulfillmentLabel({ offersSelfDelivery: true, offersPickup: true })).toBe('Self delivery, Pickup');
    expect(locationLabel(STALL)).toBe('Block A2');
    expect(locationLabel({})).toBeNull();
    expect(hoursLabel(STALL)).toBe('06:00–21:00');
  });

  it('sends only changed fields, trimmed; emptying a label sends "" to clear it', () => {
    const draft = toProfileDraft(STALL);
    expect(draft.defaultOpening).toBe('06:00');
    expect(diffProfile(STALL, draft)).toBeNull();
    expect(diffProfile(STALL, { ...draft, displayName: ' Bún riêu Cô Ba ' })).toBeNull();
    expect(diffProfile(STALL, { ...draft, buildingBlock: '', offersPickup: true, defaultClosing: '22:30' })).toEqual({
      buildingBlock: '',
      offersPickup: true,
      defaultClosing: '22:30',
    });
  });

  it('needs a name, a fulfillment mode and closing after opening', () => {
    const draft = toProfileDraft(STALL);
    expect(validateProfile(draft)).toEqual({});
    expect(validateProfile({ ...draft, displayName: ' ', offersSelfDelivery: false, defaultClosing: '06:00' })).toEqual({
      displayName: 'Enter the stall name.',
      fulfillment: 'Offer self delivery, pickup, or both.',
      defaultClosing: 'Closing must be after opening.',
    });
    expect(validateProfile({ ...draft, defaultOpening: '', unitLabel: 'x'.repeat(51) })).toMatchObject({
      defaultOpening: 'Enter an opening time.',
      unitLabel: 'Use at most 50 characters.',
    });
  });

  it('self delivery fee (ADR-093): whole VND from 0 to 1,000,000, sent as a number only while self delivery is offered', () => {
    const saved = { ...STALL, selfDeliveryFee: 10000 };
    const draft = toProfileDraft(saved);
    expect(draft.selfDeliveryFee).toBe('10000');
    expect(toProfileDraft(STALL).selfDeliveryFee).toBe('0');
    expect(diffProfile(saved, draft)).toBeNull();
    expect(diffProfile(saved, { ...draft, selfDeliveryFee: ' 0 ' })).toEqual({ selfDeliveryFee: 0 });
    expect(diffProfile(saved, { ...draft, selfDeliveryFee: '15000', offersSelfDelivery: false })).toEqual({ offersSelfDelivery: false });
    expect(validateProfile({ ...draft, selfDeliveryFee: '0' })).toEqual({});
    expect(validateProfile({ ...draft, selfDeliveryFee: '1000000' })).toEqual({});
    for (const bad of ['', '1000001', '-5', '1.5', 'abc']) {
      expect(validateProfile({ ...draft, selfDeliveryFee: bad }).selfDeliveryFee, bad).toBeTruthy();
    }
    expect(validateProfile({ ...draft, selfDeliveryFee: 'abc', offersSelfDelivery: false, offersPickup: true })).toEqual({});
  });
});
