import { lazy } from 'react';
import { createBrowserRouter, Navigate, Outlet } from 'react-router';
import {
  AccessDeniedPage,
  AuthStepRoute,
  CallbackRoute,
  DeviceVerificationPage,
  InvitePage,
  MfaPage,
  RequireAccess,
  RequireSession,
  SignInPage,
} from '@features/iam';
import { OperationalLayout, SettingsLayout } from '../layouts/OperationalLayout.jsx';
import { NotFoundPage, RootErrorPage, RouteErrorPage } from '../pages/RouteErrorPage.jsx';
import { UnavailablePage } from '../pages/UnavailablePage.jsx';
import { Layout, protectedRoutes } from './route-table.js';

// Feature pages load on demand. Until TASK-007…013 deliver them, every protected route shows the planned-page
// stand-in. A feature registers its page here by path, e.g. '/orders': lazy(() => import(...)).
const PlannedPage = lazy(() => import('../pages/PlannedPage.jsx'));
const pageComponents = {};

function protectedElement(entry) {
  if (entry.unavailable) return <UnavailablePage route={entry} />;
  const Page = pageComponents[entry.path] ?? PlannedPage;
  return (
    <RequireAccess rule={entry.access}>
      <Page />
    </RequireAccess>
  );
}

const toChild = (entry, base = '') => ({
  path: base ? entry.path.slice(base.length + 1) : entry.path === '/' ? undefined : entry.path.slice(1),
  index: entry.path === '/' || undefined,
  element: protectedElement(entry),
  handle: { route: entry },
});

/**
 * The route tree. Exported so tests can build a memory router from the same definition.
 * @param {object} [options]
 * @param {import('react-router').RouteObject[]} [options.extraProtected]  more routes inside the operational shell
 *   (behind RequireSession and the shell's error boundary); used by tests to mount probe pages.
 */
export function buildRoutes({ extraProtected = [] } = {}) {
  const operational = protectedRoutes.filter((r) => r.layout === Layout.OPERATIONAL);
  const settings = protectedRoutes.filter((r) => r.layout === Layout.SETTINGS);
  const firstSettingsPath = (settings.find((r) => !r.unavailable) ?? settings[0]).path;
  const authStep = (path, Page) => ({
    path: path.slice(1),
    element: (
      <AuthStepRoute path={path}>
        <Page />
      </AuthStepRoute>
    ),
  });

  return [
    {
      element: <Outlet />,
      errorElement: <RootErrorPage />,
      children: [
        authStep('/login', SignInPage),
        authStep('/login/mfa', MfaPage),
        authStep('/login/device', DeviceVerificationPage),
        authStep('/accept-invite', InvitePage),
        { path: 'auth/callback', element: <CallbackRoute /> },
        {
          path: 'unauthorized',
          element: (
            <main id="main-content" className="auth-layout">
              <div className="auth-panel">
                <AccessDeniedPage standalone />
              </div>
            </main>
          ),
        },
        {
          element: <RequireSession />,
          children: [
            {
              element: <OperationalLayout />,
              children: [
                {
                  // Pathless boundary: a failing page renders its error inside the shell, so navigation stays usable.
                  errorElement: <RouteErrorPage />,
                  children: [
                    ...operational.map((entry) => toChild(entry)),
                    ...extraProtected,
                    {
                      path: 'settings',
                      element: <SettingsLayout />,
                      children: [
                        { index: true, element: <Navigate to={firstSettingsPath} replace /> },
                        ...settings.map((entry) => toChild(entry, '/settings')),
                      ],
                    },
                    { path: '*', element: <NotFoundPage />, handle: { title: 'Page not found' } },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ];
}

export function createAppRouter() {
  return createBrowserRouter(buildRoutes());
}
