import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '../api/ApiClientProvider.jsx';
import * as api from '../api/ui-preferences-api.js';

const key = (entity, name) => ['ui-views', entity, name];

/**
 * The saved view of one list screen (entity id, e.g. `workflow-runs`) with save and reset. `view.data.configuration` is null
 * when nothing is saved. A failure (for example the backend does not serve the route yet) leaves `view.error` set; screens
 * hide the controls then rather than fail the list.
 */
export function useSavedView(entity, name = 'default') {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const view = useQuery({
    queryKey: key(entity, name),
    queryFn: ({ signal }) => api.fetchSavedView(client, entity, name, signal),
    retry: false,
    staleTime: Infinity,
  });
  const done = (data) => queryClient.setQueryData(key(entity, name), data);
  const save = useMutation({ mutationFn: (configuration) => api.saveView(client, entity, configuration, name), onSuccess: done });
  const reset = useMutation({
    mutationFn: () => api.resetView(client, entity, name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key(entity, name) }),
  });
  return { view, save, reset };
}
