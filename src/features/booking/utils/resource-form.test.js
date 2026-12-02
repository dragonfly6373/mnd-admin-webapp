import { describe, expect, it } from 'vitest';
import { diffResource, emptyResource, toCreateBody, toResourceDraft, validateResource } from './resource-form.js';

const SAVED = { id: 'r1', name: 'Court 1', kind: 'FACILITY', timeZone: 'Asia/Ho_Chi_Minh', slotMinutes: 60, bufferMinutes: 10, capacity: 4, minParticipants: 2, variantId: null, stockLocationId: null, active: true, version: 3 };

describe('resource form', () => {
  it('checks the required fields and ranges', () => {
    const errors = validateResource({ ...emptyResource(), name: ' ', timeZone: 'Mars/Base', slotMinutes: '4', capacity: '0', bufferMinutes: '721' }, { creating: true });
    expect(Object.keys(errors).sort()).toEqual(['bufferMinutes', 'capacity', 'name', 'slotMinutes', 'timeZone']);
  });

  it('accepts a minimal creation and leaves optional fields out of the body', () => {
    const draft = { ...emptyResource(), name: ' Court 1 ' };
    expect(validateResource(draft, { creating: true })).toEqual({});
    expect(toCreateBody(draft)).toEqual({ name: 'Court 1', kind: 'FACILITY', timeZone: 'Asia/Ho_Chi_Minh', slotMinutes: 60, active: true });
  });

  it('refuses a minimum above the capacity', () => {
    const errors = validateResource({ ...emptyResource(), name: 'A', capacity: '2', minParticipants: '3' }, { creating: true });
    expect(errors.minParticipants).toMatch(/cannot be above/);
  });

  it('sends only the changed fields on edit and none when nothing changed', () => {
    expect(diffResource(SAVED, toResourceDraft(SAVED))).toBeNull();
    expect(diffResource(SAVED, { ...toResourceDraft(SAVED), name: 'Court 2', capacity: '6', active: false })).toEqual({ name: 'Court 2', capacity: 6, active: false });
  });

  it('removes the minimum with clearMinParticipants and links a variant once', () => {
    expect(diffResource(SAVED, { ...toResourceDraft(SAVED), minParticipants: '' })).toEqual({ clearMinParticipants: true });
    expect(diffResource(SAVED, { ...toResourceDraft(SAVED), variantId: ' v1 ' })).toEqual({ variantId: 'v1' });
    const linked = { ...SAVED, variantId: 'v1' };
    expect(diffResource(linked, { ...toResourceDraft(linked), variantId: '' })).toBeNull();
  });
});
