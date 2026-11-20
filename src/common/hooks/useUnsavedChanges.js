import { useEffect } from 'react';
import { useBlocker } from 'react-router';

/**
 * Guards unsaved form changes (TASK-009). While `dirty`:
 * - in-app navigation to another path is held, and the returned blocker is `state: 'blocked'` until the person
 *   chooses: `blocker.proceed()` leaves, `blocker.reset()` stays (render <UnsavedChangesPrompt blocker /> for that);
 * - closing or reloading the tab asks the browser's own "Leave site?" question.
 * Changes to the query string or hash alone (filters, tabs) are not held.
 */
export function useUnsavedChanges(dirty) {
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname);

  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = ''; // older browsers need it set to show the prompt
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  return blocker;
}
