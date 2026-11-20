import { describe, expect, it } from 'vitest';
import { Access, evaluateAccess, pathForStatus, safeReturnPath, UNKNOWN_GRANTS } from './access.js';
import { SessionStatus } from './session-store.js';

const grants = (stores = {}, platform = []) => ({
  known: true,
  platform: new Set(platform),
  stores: new Map(Object.entries(stores).map(([id, codes]) => [id, new Set(codes)])),
});

describe('evaluateAccess', () => {
  it('public and session rules never depend on grants', () => {
    expect(evaluateAccess(Access.PUBLIC)).toBe('allowed');
    expect(evaluateAccess(Access.SESSION, grants())).toBe('allowed');
  });

  it('permission rules are "unverified" while grants are unknown (decision D1: the backend decides)', () => {
    expect(evaluateAccess(Access.store('fulfillment.warehouse'), UNKNOWN_GRANTS)).toBe('unverified');
    expect(evaluateAccess(Access.platform('platform.roles.manage'))).toBe('unverified');
  });

  it('store rules pass if any store grants any listed code; otherwise denied', () => {
    const rule = Access.store('fulfillment.warehouse', 'fulfillment.self_delivery');
    expect(evaluateAccess(rule, grants({ s1: ['customer.groups.manage'], s2: ['fulfillment.self_delivery'] }))).toBe('allowed');
    expect(evaluateAccess(rule, grants({ s1: ['customer.groups.manage'] }))).toBe('denied');
    expect(evaluateAccess(rule, grants({}, ['fulfillment.warehouse']))).toBe('denied'); // platform codes don't count
  });

  it('platform rules use platform permissions only; unknown rule kinds fail closed', () => {
    expect(evaluateAccess(Access.platform('platform.roles.manage'), grants({}, ['platform.roles.manage']))).toBe('allowed');
    expect(evaluateAccess(Access.platform('platform.roles.manage'), grants({ s1: ['platform.roles.manage'] }))).toBe('denied');
    expect(evaluateAccess({ kind: 'role', anyOf: ['ADMIN'] }, grants())).toBe('denied');
  });

  it('"any" rules pass when one inner rule passes (store code or its platform equivalent)', () => {
    const rule = Access.any(Access.store('catalog.read'), Access.platform('platform.catalog.read'));
    expect(evaluateAccess(rule, grants({ s1: ['catalog.read'] }))).toBe('allowed');
    expect(evaluateAccess(rule, grants({}, ['platform.catalog.read']))).toBe('allowed');
    expect(evaluateAccess(rule, grants({ s1: ['catalog.manage'] }))).toBe('denied');
    expect(evaluateAccess(rule, UNKNOWN_GRANTS)).toBe('unverified');
    expect(evaluateAccess(Access.any(Access.SESSION, Access.store('x')), grants())).toBe('allowed');
  });
});

describe('safeReturnPath', () => {
  it('keeps same-origin app paths, with query and hash', () => {
    expect(safeReturnPath('/orders?page=2#top')).toBe('/orders?page=2#top');
    expect(safeReturnPath('/catalog/products/p_1')).toBe('/catalog/products/p_1');
  });

  it.each([
    ['https://evil.test/x'],
    ['//evil.test/x'],
    ['/\\evil.test'],
    ['javascript:alert(1)'],
    ['orders'],
    ['/orders\nSet-Cookie: x'],
    [''],
    [null],
    [{ pathname: '/orders' }],
  ])('rejects %j (open redirect / malformed)', (candidate) => {
    expect(safeReturnPath(candidate)).toBe('/');
  });

  it('never returns to an auth page (would loop)', () => {
    for (const path of ['/login', '/login/mfa', '/auth/callback?code=1', '/accept-invite', '/unauthorized']) {
      expect(safeReturnPath(path, '/home')).toBe('/home');
    }
    expect(safeReturnPath('/login-history')).toBe('/login-history'); // prefix match is per segment
  });
});

describe('pathForStatus', () => {
  it('maps each non-live status to its step, and a live session to null', () => {
    expect(pathForStatus(SessionStatus.AUTHENTICATED)).toBeNull();
    expect(pathForStatus(SessionStatus.MFA_PENDING)).toBe('/login/mfa');
    expect(pathForStatus(SessionStatus.DEVICE_PENDING)).toBe('/login/device');
    expect(pathForStatus(SessionStatus.INVITE_PENDING)).toBe('/accept-invite');
    for (const status of [SessionStatus.ANONYMOUS, SessionStatus.EXPIRED, SessionStatus.LOGGED_OUT]) {
      expect(pathForStatus(status)).toBe('/login');
    }
  });
});
