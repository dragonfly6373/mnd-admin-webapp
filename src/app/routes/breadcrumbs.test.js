import { describe, expect, it } from 'vitest';
import { breadcrumbsFor } from './breadcrumbs.js';
import { protectedRoutes } from './route-table.js';

const entry = (path) => protectedRoutes.find((r) => r.path === path);

describe('breadcrumbsFor', () => {
  it('builds section > ancestors > current, filling params into ancestor links', () => {
    expect(breadcrumbsFor(entry('/orders/:id/returns'), { id: 'ord 1' })).toEqual([
      { title: 'Orders', href: '/orders' },
      { title: 'Order', href: '/orders/ord%201' },
      { title: 'Returns', href: null },
    ]);
  });

  it('prepends the navigation section as plain text when it differs from the first crumb', () => {
    expect(breadcrumbsFor(entry('/catalog/products/:id'), { id: 'p1' })).toEqual([
      { title: 'Catalog', href: null },
      { title: 'Products', href: '/catalog/products' },
      { title: 'Product', href: null },
    ]);
    expect(breadcrumbsFor(entry('/settings/regions'))).toEqual([
      { title: 'Settings', href: null },
      { title: 'Regions', href: null },
    ]);
  });

  it("uses the page's own title for the current crumb", () => {
    expect(breadcrumbsFor(entry('/orders/:id'), { id: 'o1' }, 'Order #1042').at(-1)).toEqual({ title: 'Order #1042', href: null });
  });

  it('returns nothing when the trail would only repeat the title (top-level pages, dashboard, unknown)', () => {
    expect(breadcrumbsFor(entry('/orders'))).toEqual([]);
    expect(breadcrumbsFor(entry('/'))).toEqual([]);
    expect(breadcrumbsFor({ title: 'Page not found' })).toEqual([]);
    expect(breadcrumbsFor(null)).toEqual([]);
  });
});
