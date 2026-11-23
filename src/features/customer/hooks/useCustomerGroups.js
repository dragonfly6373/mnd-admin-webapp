import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import * as api from '../api/customer-group-api.js';
import { customerKeys } from './useCustomers.js';

// Group keys live under customerKeys, so `customerKeys.all` refreshes customers and groups together.
const groupsKey = (storeId) => customerKeys.list({ kind: 'groups', storeId });
const membersKey = (groupId) => customerKeys.list({ kind: 'groupMembers', groupId });

/** The store's active groups (not paged). Needs `customer.groups.manage`. */
export function useCustomerGroups(storeId) {
  const client = useApiClient();
  return useQuery({
    queryKey: groupsKey(storeId),
    queryFn: ({ signal }) => api.listGroups(client, storeId, signal),
  });
}

/** A group's member IDs. Used when the caller cannot read customers; otherwise the customer list supplies names. */
export function useGroupMembers(groupId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: membersKey(groupId),
    queryFn: ({ signal }) => api.listGroupMembers(client, groupId, signal),
    enabled,
  });
}

export function useCreateGroup(storeId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: groupsKey(storeId) });
  return useMutation({
    mutationFn: ({ name }) => api.createGroup(client, { storeId, name }),
    onSuccess: refresh,
    onError: (error) => error?.kind === 'conflict' && refresh(),
  });
}

/**
 * Add or remove one customer. A membership change shows in the customer list, the customer's detail (groups) and the
 * group's members, so it refreshes every customer query (RULES §9: a change affecting the whole feature). A 404
 * means the screen is stale, so it refreshes too.
 */
function useMembershipChange(mutationFn) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: customerKeys.all });
  return useMutation({
    mutationFn,
    onSuccess: refresh,
    onError: (error) => error?.kind === 'not-found' && refresh(),
  });
}

export function useAddGroupMember(groupId) {
  const client = useApiClient();
  return useMembershipChange(({ customerId }) => api.addGroupMember(client, groupId, customerId));
}

export function useRemoveGroupMember(groupId) {
  const client = useApiClient();
  return useMembershipChange(({ customerId }) => api.removeGroupMember(client, groupId, customerId));
}
