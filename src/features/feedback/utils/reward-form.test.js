import { describe, expect, it } from 'vitest';
import { toRewardBody, validateReward } from './reward-form.js';

describe('reward form', () => {
  it('trims the ID and sends null to clear', () => {
    expect(toRewardBody(' promo_1 ', 5)).toEqual({ version: 5, promotionId: 'promo_1' });
    expect(toRewardBody('  ', 5)).toEqual({ version: 5, promotionId: null });
  });
  it('refuses an ID longer than the backend accepts', () => {
    expect(validateReward('x'.repeat(256)).promotionId).toBeTruthy();
    expect(validateReward('promo_1')).toEqual({});
  });
});
