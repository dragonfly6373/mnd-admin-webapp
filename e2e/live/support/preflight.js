import { SEEDED_ENV, checkDevStack, loadLocalEnv } from './dev-stack.js';

// Global setup of the live suite (playwright.live.config.js): stop before any spec when the dev stack is not up.
// Workers inherit process.env, so specs read whether the seed has run from SEEDED_ENV.
export default async function preflight() {
  loadLocalEnv();
  const { seeded } = await checkDevStack();
  process.env[SEEDED_ENV] = seeded ? '1' : '0';
  console.log(seeded ? 'Live preflight: dev stack up, owner identity seeded.' : 'Live preflight: dev stack up, not seeded yet (owner login is 401; `./run.sh dev-seed`, E01-T17).');
}
