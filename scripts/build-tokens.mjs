#!/usr/bin/env node
// Generates design/tokens.css from design/tokens.json.
// Run: node scripts/build-tokens.mjs
//
// tokens.json is the single source of truth. Never hand-edit tokens.css.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tokens = JSON.parse(readFileSync(join(root, 'design/tokens.json'), 'utf8'));

const kebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

// Colours are themed (light/dark/high contrast). Everything else is theme-independent.
const themed = [];
const highLight = [];
const highDark = [];
const flat = [];

for (const [name, value] of Object.entries(tokens.color)) {
  themed.push([`--color-${kebab(name)}`, value.light, value.dark]);
  if (value.lightHigh !== undefined) highLight.push([`--color-${kebab(name)}`, value.lightHigh]);
  if (value.darkHigh !== undefined) highDark.push([`--color-${kebab(name)}`, value.darkHigh]);
}

for (const group of ['radius', 'space', 'font', 'shadow', 'motion', 'chrome', 'wallpaper']) {
  for (const [name, value] of Object.entries(tokens[group] || {})) {
    flat.push([`--${group}-${kebab(name)}`, value]);
  }
}

const decls = (pairs, idx) =>
  pairs.map((p) => `  ${p[0]}: ${idx === undefined ? p[1] : p[idx]};`).join('\n');

const reduceMotion = (indent) => [
  `${indent}--motion-fast: var(--motion-reduce);`,
  `${indent}--motion-base: var(--motion-reduce);`
].join('\n');

const css = `/* GENERATED FILE — do not edit.
   Source: design/tokens.json
   Rebuild: node scripts/build-tokens.mjs
*/

:root {
${decls(flat)}

  /* light theme (default) */
${decls(themed, 1)}
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) {
${decls(themed, 2).replace(/^/gm, '  ')}
  }
}

:root[data-theme='dark'] {
${decls(themed, 2)}
}

:root[data-theme='light'] {
${decls(themed, 1)}
}

/* High contrast keeps the same token names so components do not need variants. */
:root[data-contrast='high'] {
${decls(highLight)}
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light'])[data-contrast='high'] {
${decls(highDark).replace(/^/gm, '  ')}
  }
}

:root[data-theme='dark'][data-contrast='high'] {
${decls(highDark)}
}

:root[data-theme='light'][data-contrast='high'] {
${decls(highLight)}
}

/* Reduced motion follows the OS preference or the in-shell accessibility switch. */
@media (prefers-reduced-motion: reduce) {
  :root {
${reduceMotion('    ')}
  }
}

:root[data-motion='reduced'] {
${reduceMotion('  ')}
}
`;

writeFileSync(join(root, 'design/tokens.css'), css);
console.log(
  `design/tokens.css written — ${themed.length} themed, ${flat.length} static tokens, ` +
  `${highLight.length} high-contrast pairs`
);
