import { createContext, useContext, useEffect } from 'react';
import { createPortal } from 'react-dom';

/**
 * Lets a page talk to the shell's page header without knowing about the shell:
 * - usePageTitle('Order #1042') replaces the route's default title (also used for document.title).
 * - <PageActions>…</PageActions> renders buttons into the header's action area.
 * The shell (src/app) provides the context; outside a shell both are no-ops.
 */
export const PageChromeContext = createContext(null);

export function usePageTitle(title) {
  const chrome = useContext(PageChromeContext);
  const setTitle = chrome?.setTitle;
  useEffect(() => {
    if (!setTitle || !title) return undefined;
    setTitle(title);
    return () => setTitle(null);
  }, [setTitle, title]);
}

export function PageActions({ children }) {
  const target = useContext(PageChromeContext)?.actionsElement;
  return target ? createPortal(children, target) : null;
}
