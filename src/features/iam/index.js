// Public API of the `iam` feature. Other features and src/app may import ONLY from this file
// (as '@features/iam'). Everything else in this folder is private. See .rules/RULES.md §8.

// Session (TASK-004). src/app creates the store and wires it into the HTTP client.
export { createSessionStore, SessionStatus } from './utils/session-store.js';
export { createDeviceTokenStore } from './utils/device-token-store.js';
export { createIdTokenSource } from './api/id-token-sources.js';
export { SessionProvider } from './components/SessionProvider.jsx';
export { useSession } from './hooks/session-context.js';
export { AuthGate, SessionMenu } from './components/AuthGate.jsx';

// Step-up verification (ADR-029) for guarded mutations in any feature.
export { StepUpProvider } from './components/StepUpProvider.jsx';
export { useStepUp, StepUpCancelledError } from './hooks/step-up-context.js';
export { StepUpAction, STEP_UP_HEADER } from './api/auth-api.js';
