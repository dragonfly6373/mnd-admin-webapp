// @vitest-environment node
// Regression test for the architecture boundaries in .rules/RULES.md §8 (TASK-002, made permanent in TASK-003).
// Lints tests/architecture/fixture/ with the project's real eslint.config.js. Files named `valid-*` must be clean;
// files named `bad-*` must report the listed rule.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { beforeAll, describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../../', import.meta.url));
const fixtureRoot = fileURLToPath(new URL('./fixture/', import.meta.url));

const CASES = [
  ['src/main.jsx', null],
  ['src/app/App.jsx', null],
  ['src/app/valid-imports.js', null],
  ['src/common/util.js', null],
  ['src/features/catalog/index.js', null],
  ['src/features/catalog/valid-own-private.js', null],
  ['src/features/oms/valid-imports.js', null],
  ['src/app/bad-deep-feature-import.js', 'boundaries/dependencies'],
  ['src/features/oms/bad-deep-alias.js', 'boundaries/dependencies'],
  ['src/features/oms/bad-deep-relative.js', 'boundaries/dependencies'],
  ['src/features/oms/bad-imports-app.js', 'boundaries/dependencies'],
  ['src/common/bad-imports-feature.js', 'boundaries/dependencies'],
  ['src/common/bad-imports-app.js', 'boundaries/dependencies'],
  ['src/stray/bad-unknown-file.js', 'boundaries/no-unknown-files'],
  ['src/common/api/bad-plain-module-imports-react.js', 'no-restricted-imports'],
  // ADR-001: UI/CSS frameworks are rejected everywhere, including files with their own import restrictions.
  ['src/features/catalog/bad-imports-ui-library.js', 'no-restricted-imports'],
  ['src/common/api/bad-plain-module-imports-ui-library.js', 'no-restricted-imports'],
];

const readPaths = (dir) => JSON.parse(readFileSync(`${dir}jsconfig.json`, 'utf8')).compilerOptions.paths;

describe('architecture boundaries (eslint.config.js)', () => {
  let byFile;

  beforeAll(async () => {
    const eslint = new ESLint({
      cwd: fixtureRoot,
      overrideConfigFile: `${repoRoot}eslint.config.js`,
      ignore: false, // the fixture is ignored by the normal `npm run lint`
      // The boundaries root path and the alias resolver both default to process.cwd() (the repo root).
      // Re-point only those two settings at the fixture; every rule and element pattern is the real config.
      overrideConfig: {
        files: ['src/**/*.{js,jsx}'],
        settings: {
          'boundaries/root-path': fixtureRoot,
          'import/resolver': { typescript: { project: `${fixtureRoot}jsconfig.json` } },
        },
      },
    });
    const results = await eslint.lintFiles(CASES.map(([file]) => `${fixtureRoot}${file}`));
    byFile = Object.fromEntries(results.map((r) => [r.filePath.slice(fixtureRoot.length), r.messages]));
  }, 60_000);

  it('fixture aliases match the real jsconfig.json', () => {
    expect(readPaths(fixtureRoot)).toEqual(readPaths(repoRoot));
  });

  it.each(CASES)('%s -> %s', (file, expectedRule) => {
    const messages = byFile[file];
    expect(messages, `${file} was not linted`).toBeDefined();
    if (expectedRule === null) {
      expect(messages.map((m) => `${m.ruleId}: ${m.message}`)).toEqual([]);
    } else {
      expect(messages.map((m) => m.ruleId)).toContain(expectedRule);
    }
  });

  it('deep feature imports explain the public-API fix', () => {
    const [message] = byFile['src/features/oms/bad-deep-alias.js'];
    expect(message.message).toBe('Import the "catalog" feature only through its public API: @features/catalog');
  });
});
