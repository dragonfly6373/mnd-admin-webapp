import { describe, expect, it } from 'vitest';
import { channelFieldFor, createBody, draftLocations, toChannelDraft, updateBody, validateChannel } from './channel-form.js';

const WEB = { id: 'sc_web', name: 'Web shop', description: 'Main storefront', disabled: false, stockLocationIds: ['loc_hn', 'loc_sg'] };
const OLD = { id: 'sc_old', name: 'Old', description: null, disabled: true, stockLocationIds: [] };
const edit = (channel, changes) => ({ ...toChannelDraft(channel), ...changes });

describe('sales channel form', () => {
  it('a new channel starts enabled and empty; creation sends only what is set', () => {
    const draft = toChannelDraft(null);
    expect(draft).toMatchObject({ name: '', enabled: true, linked: [] });
    expect(createBody({ ...draft, name: ' Pop-up ' })).toEqual({ name: 'Pop-up', disabled: false });
    expect(createBody({ ...draft, name: 'Pop-up', description: ' Weekend ', linked: ['loc_sg'], otherLocationIds: 'loc_x, loc_sg' })).toEqual({
      name: 'Pop-up',
      description: 'Weekend',
      disabled: false,
      stockLocationIds: ['loc_sg', 'loc_x'],
    });
  });

  it('an edit sends only changes: renames, cleared descriptions, link additions and removals', () => {
    expect(updateBody(WEB, edit(WEB))).toBeNull();
    expect(updateBody(WEB, edit(WEB, { name: 'Web', description: '' }))).toEqual({ name: 'Web', description: '' });
    expect(updateBody(WEB, edit(WEB, { enabled: false, linked: ['loc_hn'], otherLocationIds: 'loc_dn' }))).toEqual({
      disabled: true,
      addStockLocationIds: ['loc_dn'],
      removeStockLocationIds: ['loc_sg'],
    });
    expect(updateBody(OLD, edit(OLD, { enabled: true }))).toEqual({ disabled: false });
  });

  it('typed IDs join the ticked ones without duplicates', () => {
    expect(draftLocations(edit(WEB, { otherLocationIds: 'loc_sg loc_dn' }))).toEqual(['loc_hn', 'loc_sg', 'loc_dn']);
  });

  it('requires a name, and new links only where the backend allows them', () => {
    expect(validateChannel(edit(null, { name: ' ' }), null)).toHaveProperty('name');
    expect(validateChannel(edit(null, { name: 'x', enabled: false, linked: ['loc_hn'] }), null)).toHaveProperty('locations');
    expect(validateChannel(edit(OLD, { linked: ['loc_hn'] }), OLD)).toHaveProperty('locations');
    expect(validateChannel(edit(OLD, { enabled: true, linked: ['loc_hn'] }), OLD)).toEqual({});
    // An enabled channel links first and disables after, in the same request.
    expect(validateChannel(edit(WEB, { enabled: false, otherLocationIds: 'loc_dn' }), WEB)).toEqual({});
    const many = Array.from({ length: 21 }, (_, i) => `loc_${i}`).join(',');
    expect(validateChannel(edit(null, { name: 'x', otherLocationIds: many }), null)).toHaveProperty('locations');
  });

  it('maps backend field paths to form fields', () => {
    expect(channelFieldFor('addStockLocationIds[2]')).toBe('locations');
    expect(channelFieldFor('stockLocationIds')).toBe('locations');
    expect(channelFieldFor('disabled')).toBe('enabled');
    expect(channelFieldFor('name')).toBe('name');
  });
});
