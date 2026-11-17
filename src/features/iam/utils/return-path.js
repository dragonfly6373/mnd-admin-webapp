// Safe post-login return locations (TASK-005). Shared by the session store and the route guards.

const AUTH_PATHS = ['/login', '/auth/callback', '/accept-invite', '/unauthorized'];

/**
 * A return location is honoured only if it is a same-origin app path. That excludes absolute and
 * protocol-relative URLs (an open redirect), backslash tricks, and the auth pages themselves (a redirect loop).
 */
export function safeReturnPath(candidate, fallback = '/') {
  if (typeof candidate !== 'string' || !candidate.startsWith('/') || candidate.startsWith('//')) return fallback;
  if (candidate.includes('\\') || [...candidate].some((ch) => ch.charCodeAt(0) < 0x20)) return fallback;
  let url;
  try {
    url = new URL(candidate, 'https://app.invalid');
  } catch {
    return fallback;
  }
  if (url.origin !== 'https://app.invalid') return fallback;
  if (AUTH_PATHS.some((path) => url.pathname === path || url.pathname.startsWith(`${path}/`))) return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}
