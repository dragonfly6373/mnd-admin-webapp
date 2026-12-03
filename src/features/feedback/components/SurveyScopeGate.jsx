import { useLocation } from 'react-router';
import { RequireStore } from '@features/storeconfig';
import { PLATFORM_SCOPE, isPlatformPath } from '../utils/scope.js';

/**
 * Gives a survey page its scope: the platform under `/system/`, else the current store. The platform routes are gated by
 * `platform.feedback.surveys.manage` in the route table, so no store is needed there.
 */
export function SurveyScopeGate({ children }) {
  const { pathname } = useLocation();
  if (isPlatformPath(pathname)) return children(PLATFORM_SCOPE);
  return <RequireStore>{children}</RequireStore>;
}
