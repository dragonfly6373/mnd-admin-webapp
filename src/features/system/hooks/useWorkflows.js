import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { useAccess } from '@features/iam';
import { createQueryKeys } from '@common/query/query-keys.js';
import * as api from '../api/workflow-api.js';
import { OPERATE, READ_CODES } from '../utils/workflow-copy.js';

export const workflowKeys = createQueryKeys('system-workflows');

/** Whether the person may see workflow runs: `platform.workflows.read` or `operate` (a rendering hint; the backend answers 403 otherwise). */
export function useCanReadWorkflows() {
  const { grants } = useAccess();
  return READ_CODES.some((code) => grants.platform.has(code));
}

/** Whether the person may resume or cancel a run: `platform.workflows.operate` only (a rendering hint). */
export function useCanOperateWorkflows() {
  const { grants } = useAccess();
  return grants.platform.has(OPERATE);
}

export function useWorkflowRuns(params) {
  const client = useApiClient();
  return useQuery({
    queryKey: workflowKeys.list(params),
    queryFn: ({ signal }) => api.listWorkflowRuns(client, params, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useWorkflowRun(ref) {
  const client = useApiClient();
  return useQuery({
    queryKey: workflowKeys.detail(ref),
    queryFn: ({ signal }) => api.fetchWorkflowRun(client, ref, signal),
    retry: false,
  });
}

/**
 * Resume or cancel. The server answer is awaited (no optimistic state). Every outcome that says the screen is out of date
 * (404, 409) refreshes the lists and the run too.
 */
export function useWorkflowAction(kind, ref) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: workflowKeys.all });
  return useMutation({
    mutationFn: () => (kind === 'resume' ? api.resumeWorkflowRun(client, ref) : api.cancelWorkflowRun(client, ref)),
    onSuccess: (run) => {
      queryClient.setQueryData(workflowKeys.detail(ref), run);
      refresh();
    },
    onError: (error) => {
      if (['conflict', 'not-found'].includes(error?.kind)) refresh();
    },
  });
}
