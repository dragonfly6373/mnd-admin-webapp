// Breadcrumbs from the route table (TASK-006): the navigation section, then every ancestor path that is itself a
// route, then the current page. Example: /orders/:id/returns -> Orders › Order › Returns.
import { protectedRoutes } from './route-table.js';

const byPath = new Map(protectedRoutes.map((entry) => [entry.path, entry]));

function fill(pattern, params) {
  return pattern.replace(/:([A-Za-z_]\w*)/g, (_, name) => encodeURIComponent(params[name] ?? ''));
}

/**
 * @param {{ path: string, nav?: string|null }} entry  the current route-table entry
 * @param {Record<string, string>} [params]  route params, used to build ancestor links
 * @param {string|null} [currentTitle]  a page's own title (usePageTitle), shown for the last crumb
 * @returns {Array<{ title: string, href: string|null }>}  empty when a trail would only repeat the page title.
 *   The last item is the current page (href null); the section is plain text (href null).
 */
export function breadcrumbsFor(entry, params = {}, currentTitle = null) {
  if (!entry?.path || entry.path === '/') return [];
  const segments = entry.path.split('/').filter(Boolean);
  const trail = [];
  for (let i = 1; i <= segments.length; i += 1) {
    const pattern = `/${segments.slice(0, i).join('/')}`;
    const match = byPath.get(pattern);
    if (match) trail.push({ entry: match, title: match.title, href: fill(pattern, params) });
  }
  if (trail.length === 0) return [];

  const section = trail.find((item) => item.entry.nav)?.entry.nav;
  const crumbs = trail.map(({ title, href }) => ({ title, href }));
  if (section && section !== crumbs[0].title) crumbs.unshift({ title: section, href: null });
  const last = crumbs.at(-1);
  last.href = null;
  if (currentTitle) last.title = currentTitle;
  return crumbs.length > 1 ? crumbs : [];
}
