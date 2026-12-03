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

describe('rewardOptions', () => {
  it('lists no reward, the assigned promotions with their budget, and a saved promotion that is no longer assigned', async () => {
    const { rewardOptions } = await import('./reward-form.js');
    const assigned = [{ promotionId: 'p1', code: 'THANKS10', usageLimit: 100, used: 4 }];
    expect(rewardOptions(assigned, 'p1').map((o) => o.label)).toEqual(['No reward', 'THANKS10 (4 of 100 used)']);
    expect(rewardOptions(assigned, 'gone').at(-1)).toEqual({ value: 'gone', label: 'gone (no longer assigned to this store)' });
    expect(rewardOptions([], null)).toEqual([{ value: '', label: 'No reward' }]);
  });
});
