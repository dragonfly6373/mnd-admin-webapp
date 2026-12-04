import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { createQueryKeys } from '@common/query/query-keys.js';
import { useCurrentStore } from '@features/storeconfig';
import * as api from '../api/booking-api.js';
import { Codes } from '../utils/booking-copy.js';

export const bookingKeys = createQueryKeys('booking');

/** What the current store's grants allow (rendering hints; the backend decides). `booking.manage` does not imply read. */
export function useBookingAccess() {
  const { permissions } = useCurrentStore();
  return { canRead: permissions.includes(Codes.READ), canManage: permissions.includes(Codes.MANAGE) };
}

export function useResources(storeId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: bookingKeys.list({ kind: 'resources', storeId }),
    queryFn: ({ signal }) => api.listResources(client, storeId, signal),
    enabled,
  });
}

export function useResource(storeId, resourceId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: bookingKeys.detail({ kind: 'resource', id: resourceId, storeId }),
    queryFn: ({ signal }) => api.fetchResource(client, storeId, resourceId, signal),
    enabled: enabled && Boolean(resourceId),
  });
}

export function useSlots(storeId, params, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: bookingKeys.list({ kind: 'slots', storeId, ...params }),
    queryFn: ({ signal }) => api.listSlots(client, storeId, params, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useRoster(storeId, params, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: bookingKeys.list({ kind: 'roster', storeId, ...params }),
    queryFn: ({ signal }) => api.listRoster(client, storeId, params, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/**
 * A configuration write changes resources and the slots generated from them, so it refreshes the whole feature (RULES §9).
 * After a 404 or 409 the screen is known to be stale, so it does the same.
 */
function useBookingWrite(mutationFn) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: bookingKeys.all });
  return useMutation({
    mutationFn,
    onSuccess: refresh,
    onError: (error) => {
      if (error?.kind === 'conflict' || error?.kind === 'not-found') refresh();
    },
  });
}

export function useCreateResource(storeId) {
  const client = useApiClient();
  return useBookingWrite((body) => api.createResource(client, storeId, body));
}

export function useUpdateResource(storeId, resourceId) {
  const client = useApiClient();
  return useBookingWrite((body) => api.updateResource(client, storeId, resourceId, body));
}

/** The saved weekly rules and the closures still ahead of now (backend E17-T15). Every booking write refreshes it (`bookingKeys.all`). */
export function useSchedule(storeId, resourceId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: bookingKeys.detail({ kind: 'schedule', id: resourceId, storeId }),
    queryFn: ({ signal }) => api.fetchSchedule(client, storeId, resourceId, signal),
    enabled: enabled && Boolean(resourceId),
  });
}

export function useReplaceSchedule(storeId, resourceId) {
  const client = useApiClient();
  return useBookingWrite((body) => api.replaceSchedule(client, storeId, resourceId, body));
}

export function useAddBlackout(storeId, resourceId) {
  const client = useApiClient();
  return useBookingWrite((body) => api.addBlackout(client, storeId, resourceId, body));
}

export function useRemoveBlackout(storeId, resourceId) {
  const client = useApiClient();
  return useBookingWrite((blackoutId) => api.removeBlackout(client, storeId, resourceId, blackoutId));
}

/** `{ instanceId, action, reasonCode?, idempotencyKey? }`; every outcome refreshes the roster and the slot counts. */
export function useBookingTransition(storeId) {
  const client = useApiClient();
  return useBookingWrite(({ instanceId, action, reasonCode, idempotencyKey }) =>
    api.transitionBooking(client, storeId, instanceId, action, { reasonCode, idempotencyKey }),
  );
}

/** Resolves a ticket token to its booking (TASK-055). A mutation, not a query: the token is never part of a query key or cache. */
export function useResolveTicket(storeId) {
  const client = useApiClient();
  return useMutation({ mutationFn: (token) => api.resolveTicket(client, storeId, token) });
}
