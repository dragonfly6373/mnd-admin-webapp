import { describe, expect, it } from 'vitest';
import { reasonText, toAssignBody, toStatusBody, validateReply } from './follow-up-copy.js';

const item = { version: 3, internalNote: 'called', reason: 'rule', ruleKey: 'low_nps' };

describe('follow-up helpers', () => {
  it('explains why an item opened', () => {
    expect(reasonText(item)).toBe('Rule low_nps');
    expect(reasonText({ reason: 'contact_requested' })).toBe('Asked to be contacted');
  });
  it('sends the note only when it changed', () => {
    expect(toStatusBody(item, { status: 'resolved', note: 'called' })).toEqual({ version: 3, status: 'resolved' });
    expect(toStatusBody(item, { status: 'resolved', note: ' ' })).toEqual({ version: 3, status: 'resolved', internalNote: '' });
  });
  it('clears an assignment with null and checks replies', () => {
    expect(toAssignBody(item, ' ')).toEqual({ version: 3, assigneeAuthIdentityId: null });
    expect(toAssignBody(item, ' u1 ')).toEqual({ version: 3, assigneeAuthIdentityId: 'u1' });
    expect(validateReply('  ')).toBeTruthy();
    expect(validateReply('x'.repeat(2001))).toBeTruthy();
    expect(validateReply('Thanks')).toBeNull();
  });
});
