import { createAppServices } from './providers/AppProviders.jsx';
import { createAppRouter } from './routes/router.jsx';

/**
 * Creates the app's services and router, then starts the session BEFORE the first render: an IdP callback or an
 * invite link is processed first, so guards never redirect away from it.
 * The session navigates through the router, so the router always knows the current URL.
 */
export function bootstrapApp({ services = createAppServices(), router = createAppRouter() } = {}) {
  const { pathname, search, hash } = router.state.location;
  services.session.start({
    url: new URL(`${pathname}${search}${hash}`, globalThis.location?.origin ?? 'http://localhost'),
    replaceUrl: (path) => router.navigate(path, { replace: true }),
  });
  return { services, router };
}
