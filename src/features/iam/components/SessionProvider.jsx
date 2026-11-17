import { SessionContext } from '../hooks/session-context.js';

/** Makes the app's session store available to iam screens and hooks. The store is created in src/app. */
export function SessionProvider({ store, children }) {
  return <SessionContext value={store}>{children}</SessionContext>;
}
