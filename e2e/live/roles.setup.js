// TASK-015 live setup project: signs each role in once through the real Keycloak redirect and stores its browser
// state (trusted-device token in localStorage, Keycloak SSO cookie) for the specs. A role whose stored state still
// holds a trusted device signs in with no phone code. A new device gets the device step: "Send code", the code
// from Mailpit (backend E02-T29 sink), "Verify". That step is the live device-verification check, and its
// screens are the evidence. The platform admin always passes TOTP instead (ADR-029 D2), so it never spends a code.
//
// Serial, manager first: the owner's phone has the smallest code budget, so a broken sign-in path stops on the
// manager before it can spend the owner's codes.
import { chmodSync, existsSync, mkdirSync } from 'node:fs';
import { SEEDED_ENV, USERS } from './support/dev-stack.js';
import { STATE_DIR, checkScreen, signInLive, statePath, test as setup } from './support/live.js';

setup.describe.configure({ mode: 'serial' });

setup.beforeAll(() => {
  if (process.env[SEEDED_ENV] !== '1') {
    throw new Error('The owner has no IAM identity: run `./run.sh dev-seed` and `./run.sh dev-seed-api manager` in mnd-store-api (E01-T17), then restart `./run.sh dev-stack`.');
  }
  mkdirSync(STATE_DIR, { recursive: true, mode: 0o700 });
});

for (const user of [USERS.manager, USERS.platformAdmin, USERS.owner]) {
  setup(`${user.role}: sign in through Keycloak and store the browser state`, async ({ browser }, testInfo) => {
    const path = statePath(user.role);
    const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL, storageState: existsSync(path) ? path : undefined });
    try {
      const page = await context.newPage();
      const state = await signInLive(page, user, { onScreen: (name) => checkScreen(page, testInfo, `live-${user.role}-${name}`) });
      testInfo.annotations.push({ type: 'login', description: `${user.username}: ${state}` });
      await checkScreen(page, testInfo, `live-${user.role}-dashboard`);
      await context.storageState({ path });
      chmodSync(path, 0o600); // a device token and an IdP cookie: readable by you only
    } finally {
      await context.close();
    }
  });
}
