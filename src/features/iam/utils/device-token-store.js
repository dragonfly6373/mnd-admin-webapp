// Trusted-device token persistence. TASK-004 decision D2 (approved 2026-11-17): this is the ONLY auth value
// kept in browser storage. Session, challenge, OIDC and step-up tokens stay in memory.
// Every access is guarded: private windows and blocked storage throw, and then the user simply gets the
// new-device OTP again.

export const DEVICE_TOKEN_KEY = 'mnd-admin.iam.device-token';

/** @param {() => Storage | undefined} [getStorage] */
export function createDeviceTokenStore(getStorage = () => globalThis.localStorage) {
  return {
    get() {
      try {
        return getStorage()?.getItem(DEVICE_TOKEN_KEY) || null;
      } catch {
        return null;
      }
    },
    set(token) {
      if (!token) return;
      try {
        getStorage()?.setItem(DEVICE_TOKEN_KEY, token);
      } catch {
        // storage unavailable: the next login asks for a device code again
      }
    },
    clear() {
      try {
        getStorage()?.removeItem(DEVICE_TOKEN_KEY);
      } catch {
        // nothing stored
      }
    },
  };
}

/** In-memory stand-in for tests. */
export function createMemoryDeviceTokenStore(initial = null) {
  let value = initial;
  return {
    get: () => value,
    set: (token) => {
      if (token) value = token;
    },
    clear: () => {
      value = null;
    },
  };
}
