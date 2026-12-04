import { describe, expect, it } from 'vitest';
import { groupMembers, hasHolders } from './team-members.js';

const roles = [
  { id: 'r1', code: 'owner', name: 'Owner', holderUserIds: ['u2', 'u1'] },
  { id: 'r2', code: 'packer', name: 'Packer', holderUserIds: ['u1', 'u3', 'u1'] },
  { id: 'r3', code: 'empty', name: 'Empty', holderUserIds: [] },
];

describe('groupMembers', () => {
  it('groups by user id, sorted, with each member\'s roles in role order and no duplicates', () => {
    expect(groupMembers(roles)).toEqual([
      { userId: 'u1', roles: [{ id: 'r1', code: 'owner', name: 'Owner' }, { id: 'r2', code: 'packer', name: 'Packer' }] },
      { userId: 'u2', roles: [{ id: 'r1', code: 'owner', name: 'Owner' }] },
      { userId: 'u3', roles: [{ id: 'r2', code: 'packer', name: 'Packer' }] },
    ]);
  });
  it('is empty when nobody holds a role or holders are missing', () => {
    expect(groupMembers([{ id: 'r', code: 'c', name: 'n', holderUserIds: [] }])).toEqual([]);
    expect(groupMembers([{ id: 'r', code: 'c', name: 'n' }])).toEqual([]);
  });
});

describe('hasHolders', () => {
  it('needs every role to carry the list', () => {
    expect(hasHolders(roles)).toBe(true);
    expect(hasHolders([{ id: 'r' }])).toBe(false);
    expect(hasHolders([])).toBe(false);
  });
});
