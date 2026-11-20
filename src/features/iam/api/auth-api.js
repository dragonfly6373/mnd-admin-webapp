// IAM authentication endpoints. Contract source: mnd-store-api modules/iam (AuthController, DeviceController,
// InviteController, StepUpController and their DTOs) at 8b3ece5. See TASK-004 "Contract discovery".
// Each function takes the shared HTTP client so the session store and React hooks can both use it.

const bearer = (token) => ({ headers: { Authorization: `Bearer ${token}` } });

/**
 * POST /auth/login. No session bearer is needed (the backend skips its bearer filter here).
 * @returns {Promise<{ state: 'AUTHENTICATED'|'MFA_PENDING'|'DEVICE_VERIFICATION_PENDING', authIdentityId: string,
 *   provider: string, challengeToken: string|null, sessionToken: string|null, sessionExpiresAt: string|null,
 *   deviceToken: string|null, phoneVerificationRequired: boolean }>}
 */
export async function login(client, { idToken, deviceToken, deviceLabel }) {
  const { data } = await client.post('/auth/login', {
    idToken,
    deviceToken: deviceToken || undefined,
    deviceLabel: deviceLabel || undefined,
  });
  return data;
}

/**
 * POST /auth/mfa with the MFA challenge token. Body is a 6-digit TOTP `code` or a `recoveryCode`.
 * A wrong code, a lock-out and an expired challenge are all 401 "MFA verification failed".
 * @returns {Promise<{ authIdentityId: string, accessToken: string, expiresAt: string }>}
 */
export async function completeMfa(client, challengeToken, { code, recoveryCode }) {
  const body = recoveryCode ? { recoveryCode } : { code };
  const { data } = await client.post('/auth/mfa', body, bearer(challengeToken));
  return data;
}

/**
 * POST /auth/device-verification with the device challenge token: sends an OTP to the account phone.
 * @returns {Promise<{ challengeId: string, maskedPhone: string, expiresAt: string }>}
 */
export async function requestDeviceVerification(client, challengeToken) {
  const { data } = await client.post('/auth/device-verification', undefined, bearer(challengeToken));
  return data;
}

/**
 * POST /auth/device-verification/completion. 400 wrong code, 409 code already used, 410 code expired,
 * 401 the login challenge itself is no longer valid.
 * @returns {Promise<{ authIdentityId: string, accessToken: string, expiresAt: string, deviceId: string, deviceToken: string }>}
 */
export async function completeDeviceVerification(client, challengeToken, { challengeId, code, deviceLabel }) {
  const { data } = await client.post(
    '/auth/device-verification/completion',
    { challengeId, code, deviceLabel: deviceLabel || undefined },
    bearer(challengeToken),
  );
  return data;
}

/**
 * POST /invites/accept with the current session bearer (it must carry a verified email claim).
 * @returns {Promise<{ userId: string, activeRoleIds: string[] }>}
 */
export async function acceptInvite(client, token) {
  const { data } = await client.post('/invites/accept', { token });
  return data;
}

/**
 * POST /auth/step-up: sends a STEP_UP code to the account phone.
 * @returns {Promise<{ challengeId: string, maskedPhone: string, expiresAt: string }>}
 */
export async function requestStepUp(client, { action, targetRef }) {
  const { data } = await client.post('/auth/step-up', { action, targetRef });
  return data;
}

/**
 * POST /auth/step-up/completion (phone code) or /auth/step-up/totp (authenticator code).
 * @returns {Promise<{ stepUpToken: string, action: string, targetRef: string, method: 'PHONE_OTP'|'TOTP', expiresAt: string }>}
 */
export async function completeStepUp(client, { challengeId, code }) {
  const { data } = await client.post('/auth/step-up/completion', { challengeId, code });
  return data;
}

export async function completeStepUpWithTotp(client, { action, targetRef, code }) {
  const { data } = await client.post('/auth/step-up/totp', { action, targetRef, code });
  return data;
}

/** ADR-029 StepUpAction catalog (append-only on the backend). */
export const StepUpAction = Object.freeze({
  ACCOUNT_PHONE_CHANGE: 'ACCOUNT_PHONE_CHANGE',
  STORE_SETTINGS_CHANGE: 'STORE_SETTINGS_CHANGE',
  PAYMENT_METHOD_CHANGE: 'PAYMENT_METHOD_CHANGE',
  PLATFORM_ROLE_CHANGE: 'PLATFORM_ROLE_CHANGE',
  /** A refund by a staff session (backend E07-T11, ADR-038 D9). Target: the payment ID. */
  PAYMENT_REFUND: 'PAYMENT_REFUND',
});

/** Header the guarded mutation carries the single-use proof in. */
export const STEP_UP_HEADER = 'X-Step-Up-Token';
