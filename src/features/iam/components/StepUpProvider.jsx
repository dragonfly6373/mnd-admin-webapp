import { useCallback, useRef, useState } from 'react';
import { StepUpCancelledError, StepUpContext } from '../hooks/step-up-context.js';
import { StepUpDialog } from './StepUpDialog.jsx';

/** Hosts the step-up dialog. One request at a time: a new request cancels the open one. */
export function StepUpProvider({ children }) {
  const [request, setRequest] = useState(null);
  const current = useRef(null);

  const requestProof = useCallback(
    (scope) =>
      new Promise((resolve, reject) => {
        current.current?.reject(new StepUpCancelledError());
        const next = { ...scope, id: crypto.randomUUID(), resolve, reject };
        current.current = next;
        setRequest(next);
      }),
    [],
  );

  const settle = (outcome) => {
    const active = current.current;
    current.current = null;
    setRequest(null);
    if (!active) return;
    if (outcome.token) active.resolve(outcome.token);
    else active.reject(new StepUpCancelledError());
  };

  return (
    <StepUpContext value={requestProof}>
      {children}
      {request && (
        <StepUpDialog
          key={request.id}
          action={request.action}
          targetRef={request.targetRef}
          onVerified={(token) => settle({ token })}
          onCancel={() => settle({})}
        />
      )}
    </StepUpContext>
  );
}
