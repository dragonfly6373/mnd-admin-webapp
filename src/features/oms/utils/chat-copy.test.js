import { describe, expect, it } from 'vitest';
import { checkReply, chatReasonOf, describeSendFailure, isUnknownSend, sentLength } from './chat-copy.js';

describe('chat copy', () => {
  it('counts the trimmed text and checks 1 to 1000 characters', () => {
    expect(sentLength('  hi  ')).toBe(2);
    expect(checkReply('   ')).toMatch(/Write a message/);
    expect(checkReply('x'.repeat(1000))).toBeNull();
    expect(checkReply(`${'x'.repeat(1001)}  `)).toMatch(/at most 1000 characters \(now 1001\)/);
  });
  it('branches on the stable reason, then the status; an unknown reason keeps the backend message', () => {
    const err = (kind, reason, message = 'm') => ({ kind, message, errors: reason ? [{ reason }] : [] });
    expect(chatReasonOf(err('conflict', 'orderClosed'))).toBe('orderClosed');
    expect(describeSendFailure(err('conflict', 'orderClosed')).body).toMatch(/closed/);
    expect(describeSendFailure(err('conflict', 'somethingNew', 'Backend says no')).body).toBe('Backend says no');
    expect(describeSendFailure(err('forbidden')).title).toBe('Not allowed');
    expect(describeSendFailure(err('network')).title).toBe('No answer from the server');
  });
  it('treats no answer and server errors as unknown outcomes', () => {
    expect(isUnknownSend({ kind: 'network' })).toBe(true);
    expect(isUnknownSend({ kind: 'server' })).toBe(true);
    expect(isUnknownSend({ kind: 'conflict' })).toBe(false);
  });
});
