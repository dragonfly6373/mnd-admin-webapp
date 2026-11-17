// @vitest-environment node
// RULES §6.8: the app's src/styles/ and the static designs' .rules/design/output/scss/ must stay identical.
// The only historical differences are two file names: variable(s).scss and style(s).scss.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../..', import.meta.url));
const app = join(root, 'src/styles');
const design = join(root, '.rules/design/output/scss');
const RENAMES = { 'variable.scss': 'variables.scss', 'style.scss': 'styles.scss' };

function scssFiles(dir) {
  return readdirSync(dir, { recursive: true })
    .filter((f) => f.endsWith('.scss') && statSync(join(dir, f)).isFile())
    .map((f) => relative(dir, join(dir, f)))
    .sort();
}
const normalize = (text) => text.replace(/@use "variables?"/g, '@use "variable"');

describe('shared stylesheet trees', () => {
  it('contain the same files', () => {
    expect(scssFiles(design)).toEqual(scssFiles(app).map((f) => RENAMES[f] ?? f).sort());
  });

  it.each(scssFiles(app))('%s is identical in both trees', (file) => {
    const appText = normalize(readFileSync(join(app, file), 'utf8'));
    const designText = normalize(readFileSync(join(design, RENAMES[file] ?? file), 'utf8'));
    expect(designText).toBe(appText);
  });
});
