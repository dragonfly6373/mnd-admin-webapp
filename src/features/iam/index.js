// Public API of the `iam` feature. Other features and src/app may import ONLY from this file
// (as '@features/iam'). Everything else in this folder is private. See .rules/RULES.md §8.

// Session (TASK-004). src/app creates the store and wires it into the HTTP client.
export { createSessionStore, SessionStatus } from './utils/session-store.js';
export { createDeviceTokenStore } from './utils/device-token-store.js';
export { createIdTokenSource } from './api/id-token-sources.js';
export { SessionProvider } from './components/SessionProvider.jsx';
export { useSession } from './hooks/session-context.js';
export { AccountMenu } from './components/AccountMenu.jsx';

// Routing and access (TASK-005). Guards control rendering only; the backend authorizes every request.
export { Access, evaluateAccess, safeReturnPath } from './utils/access.js';
export { useAccess, useCurrentIdentity, iamKeys, currentIdentityKey } from './hooks/useAccess.js';
export { invalidateIdentityOnForbidden } from './api/current-identity-api.js';
export { AuthStepRoute, CallbackRoute, RequireAccess, RequireSession } from './components/RouteGuards.jsx';
export { SignInPage } from './pages/SignInPage.jsx';
export { MfaPage } from './pages/MfaPage.jsx';
export { DeviceVerificationPage } from './pages/DeviceVerificationPage.jsx';
export { InvitePage } from './pages/InvitePage.jsx';
export { AccessDeniedPage } from './pages/AccessDeniedPage.jsx';

// Step-up verification (ADR-029) for guarded mutations in any feature.
export { StepUpProvider } from './components/StepUpProvider.jsx';
export { useStepUp, StepUpCancelledError } from './hooks/step-up-context.js';
export { StepUpAction, STEP_UP_HEADER } from './api/auth-api.js';
