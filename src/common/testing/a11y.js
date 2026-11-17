// Test-only accessibility check (Plan 6): runs axe-core's WCAG 2.1 A/AA rules against rendered markup.
// Never imported by app code. color-contrast is off because jsdom does not lay out or paint; contrast is
// covered by the token contrast table in .rules/design/04-storefront-theme.md and browser checks.
import axe from 'axe-core';

const OPTIONS = {
  runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
  rules: { 'color-contrast': { enabled: false } },
};

/** @returns {Promise<string[]>} one line per violation and node, empty when clean */
export async function axeViolations(container) {
  const { violations } = await axe.run(container, OPTIONS);
  return violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} (${v.help})`));
}
