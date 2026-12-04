import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { createQueryKeys } from '@common/query/query-keys.js';
import { StepUpAction, useStepUp } from '@features/iam';
import { useCurrentStore } from '@features/storeconfig';
import * as api from '../api/payment-api.js';
import { confirmTransferReceived } from '../api/payee-api.js';
import { Codes } from '../utils/payment-money.js';

export const paymentKeys = createQueryKeys('payment');

const orderPaymentsKey = (storeId, orderId) => paymentKeys.detail({ kind: 'order-payments', id: orderId, storeId });

/** The order's payment collections as the payment module records them now (not OMS's reconciled view). */
export function useOrderPayments(storeId, orderId) {
  const client = useApiClient();
  return useQuery({
    queryKey: orderPaymentsKey(storeId, orderId),
    queryFn: ({ signal }) => api.getOrderPayments(client, storeId, orderId, signal),
  });
}

/** Rendering hints from the current store's codes; the backend decides every request. */
export function usePaymentAccess() {
  const { permissions } = useCurrentStore();
  return { canRead: permissions.includes(Codes.PAYMENT_READ), canManage: permissions.includes(Codes.PAYMENT_MANAGE) };
}

/**
 * Every outcome refreshes the order's payments, failures included: a `404`/`409` means the screen was stale, and a
 * lost answer may still have moved money. `onChanged` lets the order page refresh what it shows from OMS.
 */
function useOperation(storeId, orderId, run, onChanged) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: orderPaymentsKey(storeId, orderId) });
      onChanged?.();
    },
  });
}

/** Variables: { body: { paymentId, amount }, operationKey }. No step-up (ADR-038 D9). */
export function useCapturePayment(storeId, orderId, onChanged) {
  const client = useApiClient();
  return useOperation(storeId, orderId, ({ body, operationKey }) => api.capturePayment(client, body, { operationKey }), onChanged);
}

/**
 * Variables: { body: { paymentId, amount, note? }, operationKey }. The first try goes without a proof; a
 * `STEP_UP_REQUIRED` answer opens verification for PAYMENT_REFUND on this payment, then the same request (same key)
 * is sent once more with the proof. A replay of a recorded refund needs no proof, so a retry may not ask again.
 */
export function useRefundPayment(storeId, orderId, onChanged) {
  const client = useApiClient();
  const { withStepUp } = useStepUp();
  return useOperation(
    storeId,
    orderId,
    ({ body, operationKey }) =>
      withStepUp((headers) => api.refundPayment(client, body, { operationKey, headers }), { action: StepUpAction.PAYMENT_REFUND, targetRef: body.paymentId }),
    onChanged,
  );
}

/**
 * Asks the provider about a capture or refund still `requires_reconciliation` (TASK-044, backend E07-T14).
 * Variables: { kind: 'capture' | 'refund', paymentId, operationId }. Safe to repeat. Like every operation here, every
 * outcome refreshes the order's payments, a failure included (the screen may be stale).
 */
export function useReconcileOperation(storeId, orderId, onChanged) {
  const client = useApiClient();
  return useOperation(storeId, orderId, ({ kind, paymentId, operationId }) => api.reconcileOperation(client, storeId, kind, paymentId, operationId), onChanged);
}

/**
 * Confirms that a direct VietQR transfer arrived (TASK-048, backend E07-T18). Variables: the collection ID. Safe to
 * repeat (a replay returns the same capture). Every outcome refreshes the order's payments, a failure included.
 */
export function useConfirmTransferReceived(storeId, orderId, onChanged) {
  const client = useApiClient();
  return useOperation(storeId, orderId, (collectionId) => confirmTransferReceived(client, storeId, collectionId), onChanged);
}

/** The store-wide reconciliation worklist (TASK-046, backend E07-T34); keeps the previous page on screen while the next loads. */
export function useReconciliationWorklist(storeId, { page, limit, operationKind = '' }) {
  const client = useApiClient();
  return useQuery({
    queryKey: paymentKeys.list({ kind: 'reconciliation-worklist', storeId, page, limit, operationKind }),
    queryFn: ({ signal }) => api.listReconciliationWorklist(client, storeId, { page, limit, operationKind }, signal),
    placeholderData: keepPreviousData,
  });
}

/**
 * "Check with the provider" from a worklist row: the same call as the order tab. Every outcome refreshes the worklist
 * (a settled row leaves it) and every cached order payments read, a failure included.
 */
export function useReconcileFromWorklist(storeId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, paymentId, operationId }) => api.reconcileOperation(client, storeId, kind, paymentId, operationId),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: paymentKeys.lists() });
      queryClient.invalidateQueries({ queryKey: paymentKeys.details() });
    },
  });
}
