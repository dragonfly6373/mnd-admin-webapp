import { useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ApiClientProvider } from '@common/api/ApiClientProvider.jsx';
import { createHttpClient } from '@common/api/http-client.js';
import { ErrorBoundary } from '@common/components/feedback/ErrorBoundary.jsx';
import { readApiConfig } from '@common/config/env.js';
import { createQueryClient } from '@common/query/query-client.js';

/** App-wide providers. One HTTP client and one query client per app instance. */
export function AppProviders({ children }) {
  const [httpClient] = useState(() =>
    createHttpClient({
      baseUrl: readApiConfig().baseUrl,
      // TASK-004 supplies the in-memory access token and the 401 session flow.
      getAccessToken: () => null,
    }),
  );
  const [queryClient] = useState(createQueryClient);

  return (
    <ErrorBoundary>
      <ApiClientProvider client={httpClient}>
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      </ApiClientProvider>
    </ErrorBoundary>
  );
}
