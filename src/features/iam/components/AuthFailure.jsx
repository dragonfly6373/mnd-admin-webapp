import { Alert } from '@common/components/ui/Alert.jsx';
import { describeAuthFailure } from '../utils/auth-errors.js';

/** Inline failure for an auth step: announced to screen readers, with the support reference. */
export function AuthFailure({ failure }) {
  const described = describeAuthFailure(failure);
  if (!described) return null;
  return (
    <Alert tone="danger" live="assertive">
      <p>{described.message}</p>
      {described.requestId && (
        <p className="text-small">Reference: <code>{described.requestId}</code></p>
      )}
    </Alert>
  );
}
