import { Suspense } from 'react';
import { NavLink, Outlet } from 'react-router';
import { SessionMenu, useAccess } from '@features/iam';
import { navigationFor } from '../routes/route-table.js';

export function PageLoading() {
  return <p className="text-muted" role="status">Loading…</p>;
}

/**
 * Signed-in shell: header, navigation built from the route table and access rules, and the page outlet.
 * TASK-006 owns the responsive shell; this provides the route boundary and a keyboard-usable nav.
 */
export function OperationalLayout() {
  const { evaluate } = useAccess();
  const sections = navigationFor(evaluate);
  return (
    <>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <div className="app-shell">
        <aside className="app-sidebar stack">
          <NavLink className="brand" to="/" aria-label="MND Admin home">
            <span className="brand-mark" aria-hidden="true">M</span>
            <span>MND Admin</span>
          </NavLink>
          <nav className="stack" aria-label="Main">
            {sections.map(({ section, items }) => (
              <div key={section}>
                <p className="nav-heading">{section}</p>
                <ul className="nav-list">
                  {items.map((item) => (
                    <li key={item.path}>
                      <NavLink to={item.path} end>{item.title}</NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </aside>
        <div className="app-main">
          <header className="app-header">
            <SessionMenu />
          </header>
          <main id="main-content" className="page-content stack" tabIndex={-1}>
            <Suspense fallback={<PageLoading />}>
              <Outlet />
            </Suspense>
          </main>
        </div>
      </div>
    </>
  );
}

/** Settings shell, nested in the operational one: settings sub-navigation plus the settings page. */
export function SettingsLayout() {
  const { evaluate } = useAccess();
  const items = navigationFor(evaluate, 'settings').flatMap((s) => s.items);
  return (
    <div className="settings-layout">
      <nav aria-label="Settings">
        <ul className="nav-list">
          {items.map((item) => (
            <li key={item.path}>
              <NavLink to={item.path}>{item.title}</NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div>
        <Outlet />
      </div>
    </div>
  );
}
