import { describe, expect, it } from 'vitest';
import { EMPTY_SETTINGS, settingsChanged, settingsDraft, toCopyBody, toCreateBody, toLocalInput, toUpdateBody, triggerChoices, validateSettings } from './survey-settings.js';

const NOW = new Date('2026-12-03T10:00:00Z').getTime();
const valid = { ...EMPTY_SETTINGS, name: 'After delivery' };
const SAVED = { name: 'A', trigger: 'always_on', audience: 'customer', samplingRate: 1, fatigueDays: 30, invitationTtlDays: 14, opensAt: null, closesAt: '2026-12-01T10:00:00Z', maxResponses: 50, version: 4 };

describe('survey settings checks', () => {
  it('accepts the defaults with a name', () => {
    expect(validateSettings(valid, { platform: false, mode: 'create', now: NOW })).toEqual({});
  });

  it('mirrors the backend ranges', () => {
    const errors = validateSettings({ ...valid, name: '  ', samplingRate: '0', fatigueDays: '366', invitationTtlDays: '0', maxResponses: '0' }, { platform: false, mode: 'create', now: NOW });
    expect(Object.keys(errors).sort()).toEqual(['fatigueDays', 'invitationTtlDays', 'maxResponses', 'name', 'samplingRate']);
    expect(validateSettings({ ...valid, samplingRate: '1.00001' }, { platform: false, mode: 'create' }).samplingRate).toBeTruthy();
    expect(validateSettings({ ...valid, samplingRate: '0.25' }, { platform: false, mode: 'create' })).toEqual({});
  });

  it('offers periodic only to the platform and not post-delivery to staff', () => {
    expect(triggerChoices(false, 'customer').map((t) => t.value)).toEqual(['post_delivery', 'always_on']);
    expect(triggerChoices(true, 'customer').map((t) => t.value)).toContain('periodic');
    expect(triggerChoices(true, 'store_staff').map((t) => t.value)).toEqual(['always_on', 'periodic']);
    expect(validateSettings({ ...valid, trigger: 'periodic' }, { platform: false, mode: 'create' }).trigger).toBeTruthy();
    expect(validateSettings({ ...valid, trigger: 'periodic', periodDays: '' }, { platform: true, mode: 'create' }).periodDays).toBeTruthy();
    expect(validateSettings({ ...valid, trigger: 'periodic', periodDays: '30' }, { platform: true, mode: 'create' })).toEqual({});
  });

  it('wants a future due date after the opening time, but keeps an unchanged past one on edit', () => {
    expect(validateSettings({ ...valid, closesAt: '2026-12-01T10:00' }, { platform: false, mode: 'create', now: NOW }).closesAt).toMatch(/future/);
    expect(validateSettings({ ...valid, opensAt: '2030-01-02T10:00', closesAt: '2030-01-01T10:00' }, { platform: false, mode: 'create', now: NOW }).closesAt).toMatch(/after the opening/);
    const draft = settingsDraft(SAVED);
    expect(validateSettings(draft, { platform: false, mode: 'edit', saved: SAVED, now: NOW })).toEqual({});
    expect(validateSettings({ ...draft, closesAt: '2026-12-02T10:00' }, { platform: false, mode: 'edit', saved: SAVED, now: NOW }).closesAt).toMatch(/future/);
  });
});

describe('survey settings bodies', () => {
  it('builds a create body without empty optional fields', () => {
    expect(toCreateBody(valid, { platform: false })).toEqual({ name: 'After delivery', trigger: 'post_delivery', samplingRate: 1, fatigueDays: 30, invitationTtlDays: 14 });
    const body = toCreateBody({ ...valid, trigger: 'periodic', periodDays: '7', audience: 'store_staff', maxResponses: '20' }, { platform: true });
    expect(body).toMatchObject({ audience: 'store_staff', periodDays: 7, maxResponses: 20 });
  });

  it('sends only changed fields, the settings version, and clears emptied schedule fields', () => {
    const draft = settingsDraft(SAVED);
    expect(settingsChanged(draft, SAVED)).toBe(false);
    expect(toUpdateBody({ ...draft, name: ' B ', maxResponses: '', closesAt: '' }, SAVED)).toEqual({ version: 4, name: 'B', clear: ['closesAt', 'maxResponses'] });
    expect(toUpdateBody({ ...draft, fatigueDays: '10', samplingRate: '0.5' }, SAVED)).toEqual({ version: 4, fatigueDays: 10, samplingRate: 0.5 });
    expect(settingsChanged({ ...draft, samplingRate: '1.0' }, SAVED)).toBe(false);
  });

  it('round-trips a local input value and builds a copy body', () => {
    expect(toLocalInput('not a date')).toBe('');
    expect(toLocalInput(null)).toBe('');
    expect(toCopyBody({ code: 'nps', version: 2, name: ' ', trigger: 'always_on' })).toEqual({ templateCode: 'nps', templateVersion: 2, trigger: 'always_on' });
  });
});
