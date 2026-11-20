import { createQueryKeys } from '@common/query/query-keys.js';

export const iamKeys = createQueryKeys('iam');

/** The current identity (GET /iam/me). The full key adds the session's authIdentityId. */
export const currentIdentityKey = () => [...iamKeys.all, 'me'];
