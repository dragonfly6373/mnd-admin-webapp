import { createContext, useCallback, useContext } from 'react';
import { isApiRequestError } from '@common/api/api-error.js';
import { STEP_UP_HEADER } from '../api/auth-api.js';

export const StepUpContext = createContext(null);

/** Rejection reason when the user closes the verification dialog. */
export class StepUpCancelledError extends Error {
  constructor() {
    super('Verification was cancelled');
    this.name = 'StepUpCancelledError';
  }
}

/**
 * ADR-029 step-up for guarded mutations.
 *   requestProof({ action, targetRef }) -> Promise<stepUpToken>  (opens the verification dialog)
 *   withStepUp(run, { action, targetRef }): calls run({}) and, on 403 STEP_UP_REQUIRED only, asks for a proof
 *   and calls run({ 'X-Step-Up-Token': proof }) once more. Any other failure, or a cancel, rejects.
 */
export function useStepUp() {
  const requestProof = useContext(StepUpContext);
  if (!requestProof) throw new Error('useStepUp() must be used inside <StepUpProvider>');
  const withStepUp = useCallback(
    async (run, scope) => {
      try {
        return await run({});
      } catch (error) {
        if (!isApiRequestError(error) || !error.isStepUpRequired) throw error;
        const token = await requestProof(scope);
        return run({ [STEP_UP_HEADER]: token });
      }
    },
    [requestProof],
  );
  return { requestProof, withStepUp };
}
