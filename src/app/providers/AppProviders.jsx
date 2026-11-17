import { useEffect, useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ApiClientProvider } from '@common/api/ApiClientProvider.jsx';
import { createHttpClient } from '@common/api/http-client.js';
import { ErrorBoundary } from '@common/components/feedback/ErrorBoundary.jsx';
import { readApiConfig, readOidcConfig } from '@common/config/env.js';
import { createQueryClient } from '@common/query/query-client.js';
import {
  createDeviceTokenStore,
  createIdTokenSource,
  createSessionStore,
  SessionProvider,
  StepUpProvider,
} from '@features/iam';

/**
 * Builds one HTTP client, query client and session per app instance, wired together:
 * the client reads the in-memory session token, and a 401 for that token expires the session (TASK-004).
 */
export function createAppServices({
  apiConfig = readApiConfig(),
  idTokenSource = createIdTokenSource(readOidcConfig()),
  deviceTokens = createDeviceTokenStore(),
  fetchImpl,
} = {}) {
  const queryClient = createQueryClient();
  // The session calls the backend through the same client; the getter resolves it lazily.
  const session = createSessionStore({ getClient: () => httpClient, idTokenSource, deviceTokens });
  const httpClient = createHttpClient({
    baseUrl: apiConfig.baseUrl,
    getAccessToken: session.getAccessToken,
    onUnauthorized: session.handleUnauthorized,
    ...(fetchImpl && { fetchImpl }),
  });

  // No stale authenticated UI: when the session ends (expired, logged out, restarted), drop every cached
  // server response, so the next identity never sees the previous one's data.
  let hadSession = false;
  session.subscribe(() => {
    const hasSession = session.getAccessToken() !== null;
    if (hadSession && !hasSession) queryClient.clear();
    hadSession = hasSession;
  });

  return { httpClient, queryClient, session };
}

const browserLocation = () => ({
  url: new URL(globalThis.location.href),
  replaceUrl: (path) => globalThis.history.replaceState(null, '', path),
});

/** App-wide providers. */
export function AppProviders({ children, services: provided, location = browserLocation }) {
  const [services] = useState(() => provided ?? createAppServices());
  const { httpClient, queryClient, session } = services;

  useEffect(() => {
    session.start(location());
  }, [session, location]);

  return (
    <ErrorBoundary>
      <ApiClientProvider client={httpClient}>
        <QueryClientProvider client={queryClient}>
          <SessionProvider store={session}>
            <StepUpProvider>{children}</StepUpProvider>
          </SessionProvider>
        </QueryClientProvider>
      </ApiClientProvider>
    </ErrorBoundary>
  );
}
