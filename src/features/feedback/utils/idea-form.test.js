import { describe, expect, it } from 'vitest';
import { checkTriage, ideaDraft } from './idea-form.js';

const idea = { id: 'i1', version: 3, status: 'new', visibility: 'private', duplicateOf: null, reply: null };

describe('checkTriage', () => {
  it('sends nothing when nothing changed', () => {
    expect(checkTriage(idea, ideaDraft(idea)).body).toBeNull();
  });
  it('sends only the changed fields and the version', () => {
    const { body } = checkTriage(idea, { ...ideaDraft(idea), status: 'planned', reply: ' Thanks ' });
    expect(body).toEqual({ version: 3, status: 'planned', reply: 'Thanks' });
  });
  it('needs a different original for a duplicate', () => {
    expect(checkTriage(idea, { ...ideaDraft(idea), status: 'duplicate' }).errors.duplicateOf).toBeTruthy();
    expect(checkTriage(idea, { ...ideaDraft(idea), status: 'duplicate', duplicateOf: 'i1' }).errors.duplicateOf).toBeTruthy();
    expect(checkTriage(idea, { ...ideaDraft(idea), status: 'duplicate', duplicateOf: 'i9' }).body).toEqual({ version: 3, status: 'duplicate', duplicateOf: 'i9' });
  });
  it('omits the link while the idea stays a duplicate of the same original, and when it stops being one', () => {
    const dup = { ...idea, status: 'duplicate', duplicateOf: 'i9' };
    expect(checkTriage(dup, { ...ideaDraft(dup), visibility: 'public' }).body).toEqual({ version: 3, visibility: 'public' });
    expect(checkTriage(dup, { ...ideaDraft(dup), status: 'declined', duplicateOf: 'i9' }).body).toEqual({ version: 3, status: 'declined' });
  });
  it('removes a reply with a blank one and bounds its length', () => {
    const replied = { ...idea, reply: 'ok' };
    expect(checkTriage(replied, { ...ideaDraft(replied), reply: '  ' }).body).toEqual({ version: 3, reply: '' });
    expect(checkTriage(idea, { ...ideaDraft(idea), reply: 'x'.repeat(2001) }).errors.reply).toBeTruthy();
  });
});
