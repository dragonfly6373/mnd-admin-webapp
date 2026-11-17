// @vitest-environment node
// TASK-006 acceptance: the starter's reduced-motion behaviour is preserved, and the shared stylesheet only uses
// motion that the global prefers-reduced-motion rule neutralizes (transitions and animations via tokens).
import { fileURLToPath } from 'node:url';
import { compile } from 'sass';
import { describe, expect, it } from 'vitest';

const css = compile(fileURLToPath(new URL('../../src/styles/style.scss', import.meta.url))).css;

describe('compiled style.scss', () => {
  it('keeps the global reduced-motion override', () => {
    const block = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(block).toMatch(/animation-duration: 0\.01ms !important/);
    expect(block).toMatch(/transition-duration: 0\.01ms !important/);
    expect(block).toMatch(/scroll-behavior: auto !important/);
  });

  it('every transition or animation duration comes from the motion token', () => {
    const declarations = css.match(/(transition|animation)[^;{}]*:[^;{}]*;/g) ?? [];
    const outsideReducedMotion = declarations.filter((d) => !d.includes('0.01ms') && !/iteration-count/.test(d));
    for (const declaration of outsideReducedMotion) expect(declaration).toMatch(/var\(--motion-duration\)/);
  });

  it('keeps a visible focus ring', () => {
    expect(css).toMatch(/:focus-visible\s*\{\s*outline: var\(--focus-width\) solid var\(--color-focus\)/);
  });
});
