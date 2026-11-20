import { useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ApiClientProvider } from '@common/api/ApiClientProvider.jsx';
import { createHttpClient } from '@common/api/http-client.js';
import { ErrorBoundary } from '@common/components/feedback/ErrorBoundary.jsx';
import { NotificationProvider } from '@common/components/notifications/NotificationProvider.jsx';
import { readApiConfig, readOidcConfig } from '@common/config/env.js';
import { createQueryClient } from '@common/query/query-client.js';
import {
  createDeviceTokenStore,
  createIdTokenSource,
  createSessionStore,
  invalidateIdentityOnForbidden,
  SessionProvider,
  StepUpProvider,
} from '@features/iam';
import { StoreProvider } from '@features/storeconfig';

/**
 * Builds one HTTP client, query client and session per app instance, wired together:
 * the client reads the in-memory session token, a 401 for that token expires the session (TASK-004), and a 403
 * refetches the caller's permissions from GET /iam/me, in case they changed (TASK-020).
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
    onForbidden: invalidateIdentityOnForbidden(queryClient),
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

/** App-wide providers. `services` comes from bootstrapApp() (or a test). */
export function AppProviders({ children, services: provided }) {
  const [services] = useState(() => provided ?? createAppServices());
  const { httpClient, queryClient, session } = services;

  return (
    <ErrorBoundary>
      <ApiClientProvider client={httpClient}>
        <QueryClientProvider client={queryClient}>
          <NotificationProvider>
            <SessionProvider store={session}>
              <StoreProvider>
                <StepUpProvider>{children}</StepUpProvider>
              </StoreProvider>
            </SessionProvider>
          </NotificationProvider>
        </QueryClientProvider>
      </ApiClientProvider>
    </ErrorBoundary>
  );
}
