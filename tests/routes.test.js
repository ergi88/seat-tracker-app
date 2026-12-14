/* The links between screens: href (src/lib/router.svelte.js) is a set of
 * helpers, href.accounts() and so on, never a function; a screen that calls
 * href('#/…') breaks the moment it opens, which the build does not see. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const svelteFiles = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(d =>
  d.isDirectory() ? svelteFiles(path.join(dir, d.name)) : d.name.endsWith('.svelte') ? [path.join(dir, d.name)] : []);

test('every screen links through a helper on href, never href(…) itself', () => {
  const bad = svelteFiles(path.join(ROOT, 'src')).flatMap(f =>
    fs.readFileSync(f, 'utf8').split('\n').map((l, i) => [l, i + 1]).filter(([l]) => /(^|[^.\w])href\(/.test(l))
      .map(([l, n]) => `${path.relative(ROOT, f)}:${n}: ${l.trim()}`));
  assert.deepEqual(bad, []);
});

test('What\'s new has its helper, as Settings links to it', () => {
  const router = fs.readFileSync(path.join(ROOT, 'src/lib/router.svelte.js'), 'utf8');
  assert.match(router, /whatsnew: \(\) => '#\/whatsnew'/);
});
