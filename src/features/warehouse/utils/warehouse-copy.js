// Permission codes and wording of the Warehouse area (TASK-056, backend ADR-102).
import { errorReason } from '@common/api/api-error.js';

export const WarehouseCodes = Object.freeze({
  INVENTORY_READ: 'inventory.read',
  INVENTORY_MANAGE: 'inventory.manage',
  WAREHOUSE: 'fulfillment.warehouse',
  SELF_DELIVERY: 'fulfillment.self_delivery',
  ROLES_MANAGE: 'store.roles.manage',
});

/** `errors[].reason` values the screens branch on (ADR-102). */
export const Reason = Object.freeze({
  LOCATION_REQUIRED: 'locationRequired',
});

/**
 * What a failed location-scoped read means for the screen: `choose` (400 `locationRequired`: the caller is limited to
 * some locations and must pick one), `outside` (404: the location is not in the caller's scope, or no longer exists),
 * or null (anything else: show the error with a retry).
 */
export function locationProblem(error) {
  if (!error) return null;
  if (error.kind === 'validation' && errorReason(error) === Reason.LOCATION_REQUIRED) return 'choose';
  if (error.kind === 'not-found') return 'outside';
  return null;
}

export const LOCATION_PROBLEM_COPY = Object.freeze({
  choose: 'Your account is limited to certain locations. Choose one of them to continue.',
  outside: 'This location is not one you can work at, or it no longer exists. Choose another location.',
});
