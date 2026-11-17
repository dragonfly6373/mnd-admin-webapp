import { createContext, useContext } from 'react';

const ApiClientContext = createContext(null);

/** Makes the app's HTTP client available to feature hooks. The client itself is created in src/app. */
export function ApiClientProvider({ client, children }) {
  return <ApiClientContext value={client}>{children}</ApiClientContext>;
}

/** Feature hooks call this to get the shared client. Tests wrap with a provider holding a stubbed client. */
export function useApiClient() {
  const client = useContext(ApiClientContext);
  if (!client) throw new Error('useApiClient() must be used inside <ApiClientProvider>');
  return client;
}
